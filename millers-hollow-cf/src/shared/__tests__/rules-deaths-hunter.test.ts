import { describe, expect, it } from 'vitest';
import { applyGmAction, buildNightQueue, createInitialRoomState } from '../engine';
import { fmt } from '../i18n';
import { projectStateFor } from '../projection';
import type { GmAction, NightStep, Player, RoleId, RoomState } from '../types';

function seat(id: string, role: RoleId, extra: Partial<Player> = {}): Player {
  return { id, name: id, role, alive: true, isCaptain: false, loverId: null, connected: true, isHost: false, ...extra };
}

function makeRoom(players: Player[], extra: Partial<RoomState> = {}): RoomState {
  const s = createInitialRoomState('MH-DHE');
  s.hostId = 'gm';
  s.players = [seat('gm', 'villager', { isHost: true, alive: false }), ...players];
  return Object.assign(s, extra);
}

const run = (s: RoomState, ...actions: GmAction[]) =>
  actions.reduce((acc, a) => {
    const r = applyGmAction(acc, a);
    if (r.error) throw new Error(r.error);
    return r.nextState;
  }, s);

const next: GmAction = { type: 'NEXT_NIGHT_STEP' };
const alive = (s: RoomState, id: string) => s.players.find((p) => p.id === id)!.alive;

describe('revealOnDeath', () => {
  const nightTable = (revealOnDeath?: boolean) =>
    makeRoom(
      [
        seat('w1', 'werewolf', { name: 'Wolf' }),
        seat('se', 'seer', { name: 'Sora' }),
        seat('wi', 'witch', { name: 'Wren' }),
        seat('v1', 'villager', { name: 'Vinh' }),
        seat('v2', 'villager', { name: 'Vy' }),
      ],
      {
        phase: 'NIGHT',
        round: 1,
        nightQueue: ['werewolf', 'witch'],
        nightStepIndex: 0,
        tableRules: revealOnDeath === undefined ? {} : { revealOnDeath },
      }
    );

  it('default (false) keeps dead cards hidden in roster and public dawn lines', () => {
    const s = run(
      nightTable(),
      { type: 'WOLF_TARGET', playerId: 'se' },
      next,
      { type: 'WITCH_SET_POISON', playerId: 'v1' },
      next
    );
    const pv = projectStateFor(s, 'v2');
    expect(pv.dawnSummary).toEqual(['Sora', 'Vinh']);
    expect(pv.dawnMsgs.map((m) => fmt(m, 'en'))).toEqual(['Sora', 'Vinh']);
    expect(pv.playerView!.roster.find((p) => p.id === 'se')!.revealedRole).toBeNull();
    expect(pv.playerView!.roster.find((p) => p.id === 'v1')!.revealedRole).toBeNull();
    expect(pv.playerView!.roster.find((p) => p.id === 'w1')!.revealedRole).toBeNull();
  });

  it('true reveals dead players in roster and public dawn lines without leaking causes or alive roles', () => {
    const s = run(
      nightTable(true),
      { type: 'WOLF_TARGET', playerId: 'se' },
      next,
      { type: 'WITCH_SET_POISON', playerId: 'v1' },
      next
    );
    const pv = projectStateFor(s, 'v2');
    expect(pv.dawnSummary).toEqual(['Sora (Seer)', 'Vinh (Simple Villager)']);
    expect(pv.dawnMsgs.map((m) => fmt(m, 'en'))).toEqual(['Sora (Seer)', 'Vinh (Simple Villager)']);
    expect(pv.dawnMsgs.map((m) => fmt(m, 'vi'))).toEqual(['Sora (Tiên Tri)', 'Vinh (Dân Làng)']);
    expect(pv.dawnSummary.join(' ')).not.toMatch(/poison|devoured/i);
    expect(pv.playerView!.roster.find((p) => p.id === 'se')!.revealedRole).toBe('seer');
    expect(pv.playerView!.roster.find((p) => p.id === 'v1')!.revealedRole).toBe('villager');
    // Living players' roles must remain hidden.
    expect(pv.playerView!.roster.find((p) => p.id === 'w1')!.revealedRole).toBeNull();
    expect(pv.playerView!.roster.find((p) => p.id === 'wi')!.revealedRole).toBeNull();
  });

  it('true also reveals a lynched player on the roster during the game', () => {
    const day = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('w2', 'werewolf'),
        seat('se', 'seer'),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { revealOnDeath: true } }
    );
    const s = run(day, { type: 'LYNCH_PLAYER', playerId: 'se' });
    const pv = projectStateFor(s, 'v1');
    expect(pv.playerView!.roster.find((p) => p.id === 'se')!.revealedRole).toBe('seer');
    expect(pv.playerView!.roster.find((p) => p.id === 'w1')!.revealedRole).toBeNull();
  });
});

describe('hunterShotWhen', () => {
  const basePlayers = (extraHunter: Partial<Player> = {}, extraV1: Partial<Player> = {}) => [
    seat('w1', 'werewolf'),
    seat('wi', 'witch'),
    seat('h', 'hunter', extraHunter),
    seat('v1', 'villager', extraV1),
    seat('v2', 'villager'),
  ];

  it('default (any) lets the Hunter shoot on wolf kill, Witch poison, lynch, and heartbreak', () => {
    const wolfKill = run(
      makeRoom(basePlayers(), { phase: 'NIGHT', round: 1, nightQueue: ['werewolf'], nightStepIndex: 0 }),
      { type: 'WOLF_TARGET', playerId: 'h' },
      next
    );
    expect(wolfKill.phase).toBe('DAWN_RESOLVE');
    expect(wolfKill.pendingResolutions[0]).toEqual({ type: 'HUNTER_SHOT', playerId: 'h' });

    const poisonKill = run(
      makeRoom(basePlayers(), { phase: 'NIGHT', round: 1, nightQueue: ['witch'], nightStepIndex: 0 }),
      { type: 'WITCH_SET_POISON', playerId: 'h' },
      next
    );
    expect(poisonKill.phase).toBe('DAWN_RESOLVE');
    expect(poisonKill.pendingResolutions[0]).toEqual({ type: 'HUNTER_SHOT', playerId: 'h' });

    const lynchKill = run(makeRoom(basePlayers(), { phase: 'DAY_DEBATE', round: 1 }), {
      type: 'LYNCH_PLAYER',
      playerId: 'h',
    });
    expect(lynchKill.phase).toBe('DAWN_RESOLVE');
    expect(lynchKill.pendingResolutions[0]).toEqual({ type: 'HUNTER_SHOT', playerId: 'h' });

    const heartbreakKill = run(
      makeRoom(basePlayers({ loverId: 'v1' }, { loverId: 'h' }), { phase: 'DAY_DEBATE', round: 1 }),
      { type: 'LYNCH_PLAYER', playerId: 'v1' }
    );
    expect(heartbreakKill.phase).toBe('DAWN_RESOLVE');
    expect(heartbreakKill.pendingResolutions[0]).toEqual({ type: 'HUNTER_SHOT', playerId: 'h' });
  });

  it('notPoisoned allows wolf kill and lynch, but blocks Witch poison and heartbreak', () => {
    const rules = { hunterShotWhen: 'notPoisoned' as const };

    const wolfKill = run(
      makeRoom(basePlayers(), { phase: 'NIGHT', round: 1, nightQueue: ['werewolf'], nightStepIndex: 0, tableRules: rules }),
      { type: 'WOLF_TARGET', playerId: 'h' },
      next
    );
    expect(wolfKill.phase).toBe('DAWN_RESOLVE');
    expect(wolfKill.pendingResolutions[0]).toEqual({ type: 'HUNTER_SHOT', playerId: 'h' });

    const lynchKill = run(
      makeRoom(basePlayers(), { phase: 'DAY_DEBATE', round: 1, tableRules: rules }),
      { type: 'LYNCH_PLAYER', playerId: 'h' }
    );
    expect(lynchKill.phase).toBe('DAWN_RESOLVE');
    expect(lynchKill.pendingResolutions[0]).toEqual({ type: 'HUNTER_SHOT', playerId: 'h' });

    const poisonKill = run(
      makeRoom(basePlayers(), { phase: 'NIGHT', round: 1, nightQueue: ['witch'], nightStepIndex: 0, tableRules: rules }),
      { type: 'WITCH_SET_POISON', playerId: 'h' },
      next
    );
    expect(poisonKill.phase).toBe('DAY_DEBATE');
    expect(poisonKill.pendingResolutions).toEqual([]);

    const heartbreakKill = run(
      makeRoom(basePlayers({ loverId: 'v1' }, { loverId: 'h' }), { phase: 'DAY_DEBATE', round: 1, tableRules: rules }),
      { type: 'LYNCH_PLAYER', playerId: 'v1' }
    );
    expect(heartbreakKill.phase).toBe('NIGHT');
    expect(heartbreakKill.pendingResolutions).toEqual([]);
  });

  it('lynchOnly allows only village lynch (not wolf, poison, or heartbreak)', () => {
    const rules = { hunterShotWhen: 'lynchOnly' as const };

    const lynchKill = run(
      makeRoom(basePlayers(), { phase: 'DAY_DEBATE', round: 1, tableRules: rules }),
      { type: 'LYNCH_PLAYER', playerId: 'h' }
    );
    expect(lynchKill.phase).toBe('DAWN_RESOLVE');
    expect(lynchKill.pendingResolutions[0]).toEqual({ type: 'HUNTER_SHOT', playerId: 'h' });

    const wolfKill = run(
      makeRoom(basePlayers(), { phase: 'NIGHT', round: 1, nightQueue: ['werewolf'], nightStepIndex: 0, tableRules: rules }),
      { type: 'WOLF_TARGET', playerId: 'h' },
      next
    );
    expect(wolfKill.phase).toBe('DAY_DEBATE');
    expect(wolfKill.pendingResolutions).toEqual([]);

    const poisonKill = run(
      makeRoom(basePlayers(), { phase: 'NIGHT', round: 1, nightQueue: ['witch'], nightStepIndex: 0, tableRules: rules }),
      { type: 'WITCH_SET_POISON', playerId: 'h' },
      next
    );
    expect(poisonKill.phase).toBe('DAY_DEBATE');
    expect(poisonKill.pendingResolutions).toEqual([]);

    // Heartbreak counts as 'any' only, even when the Lover was lynched.
    const heartbreakFromLynch = run(
      makeRoom(basePlayers({ loverId: 'v1' }, { loverId: 'h' }), { phase: 'DAY_DEBATE', round: 1, tableRules: rules }),
      { type: 'LYNCH_PLAYER', playerId: 'v1' }
    );
    expect(heartbreakFromLynch.phase).toBe('NIGHT');
    expect(heartbreakFromLynch.pendingResolutions).toEqual([]);
  });
});

describe('hunterPreAims', () => {
  const players = () => [
    seat('w1', 'werewolf'),
    seat('w2', 'werewolf'),
    seat('h', 'hunter'),
    seat('wi', 'witch'),
    seat('v1', 'villager'),
    seat('v2', 'villager'),
  ];

  it('default (false) does not add hunter to the night queue and refuses HUNTER_AIM', () => {
    expect(buildNightQueue(players(), 1)).toEqual(['werewolf', 'witch']);
    expect(buildNightQueue(players(), 2)).toEqual(['werewolf', 'witch']);

    const s = makeRoom(players(), { phase: 'NIGHT', round: 1, nightQueue: ['werewolf', 'witch'], nightStepIndex: 0 });
    const refused = applyGmAction(s, { type: 'HUNTER_AIM', playerId: 'v1' });
    expect(refused.error).toBeTruthy();
    expect(refused.nextState).toBe(s);
  });

  it('true adds hunter after the wolves while alive, omits when dead, and keeps aim secret from players', () => {
    const rules = { hunterPreAims: true };
    const withLoneWolves = [
      seat('w1', 'werewolf'),
      seat('ww', 'white_werewolf'),
      seat('bb', 'big_bad_wolf'),
      seat('h', 'hunter'),
      seat('wi', 'witch'),
      seat('v1', 'villager'),
    ];
    expect(buildNightQueue(withLoneWolves, 1, false, false, rules)).toEqual([
      'werewolf',
      'big_bad_wolf',
      'hunter',
      'witch',
    ]);
    expect(buildNightQueue(withLoneWolves, 2, false, false, rules)).toEqual([
      'werewolf',
      'white_werewolf',
      'big_bad_wolf',
      'hunter',
      'witch',
    ]);

    const deadHunter = players().map((p) => (p.id === 'h' ? { ...p, alive: false } : p));
    expect(buildNightQueue(deadHunter, 2, false, false, rules)).toEqual(['werewolf', 'witch']);

    const night = makeRoom(players(), {
      phase: 'NIGHT',
      round: 1,
      nightQueue: ['werewolf', 'hunter', 'witch'],
      nightStepIndex: 1,
      tableRules: rules,
    });
    expect(applyGmAction(night, { type: 'HUNTER_AIM', playerId: 'h' }).error).toBeTruthy();
    // Clearing pin is refused when hunterMayHoldFire is false.
    expect(applyGmAction(night, { type: 'HUNTER_AIM', playerId: null }).error).toBeTruthy();

    const aimed = run(night, { type: 'HUNTER_AIM', playerId: 'w1' });
    expect(aimed.hunterAimId).toBe('w1');
    expect(projectStateFor(aimed, 'gm').gmState!.hunterAimId).toBe('w1');
    expect(JSON.stringify(projectStateFor(aimed, 'v1'))).not.toContain('hunterAimId');

    // When hunterMayHoldFire is on, clearing the pin is allowed.
    const optionalPin = makeRoom(players(), {
      phase: 'NIGHT',
      round: 1,
      nightQueue: ['werewolf', 'hunter', 'witch'],
      nightStepIndex: 1,
      hunterAimId: 'w1',
      tableRules: { hunterPreAims: true, hunterMayHoldFire: true },
    });
    const cleared = run(optionalPin, { type: 'HUNTER_AIM', playerId: null });
    expect(cleared.hunterAimId).toBeNull();
  });

  it('auto-resolves the pinned shot on night death and day lynch without DAWN_RESOLVE', () => {
    const rules = { hunterPreAims: true };
    const night = makeRoom(players(), {
      phase: 'NIGHT',
      round: 1,
      nightQueue: ['werewolf', 'hunter', 'witch'],
      nightStepIndex: 0,
      tableRules: rules,
    });

    const dawn = run(
      night,
      { type: 'WOLF_TARGET', playerId: 'h' },
      next,
      { type: 'HUNTER_AIM', playerId: 'w1' },
      next,
      next
    );
    expect(dawn.phase).toBe('DAY_DEBATE');
    expect(dawn.pendingResolutions).toEqual([]);
    expect(alive(dawn, 'h')).toBe(false);
    expect(alive(dawn, 'w1')).toBe(false);
    expect(dawn.dawnDeadIds).toEqual(['h', 'w1']);
    expect(dawn.hunterAimId).toBeUndefined();

    // Day lynch with a living pin also auto-resolves without DAWN_RESOLVE.
    const day = makeRoom(players(), {
      phase: 'DAY_DEBATE',
      round: 1,
      hunterAimId: 'w1',
      tableRules: rules,
    });
    const afterLynch = run(day, { type: 'LYNCH_PLAYER', playerId: 'h' });
    expect(afterLynch.phase).toBe('NIGHT');
    expect(afterLynch.round).toBe(2);
    expect(afterLynch.pendingResolutions).toEqual([]);
    expect(alive(afterLynch, 'h')).toBe(false);
    expect(alive(afterLynch, 'w1')).toBe(false);
  });

  it('falls back to HUNTER_SHOT when there is no pin, pin is dead, or pin dies the same night', () => {
    const rules = { hunterPreAims: true };

    // No pin recorded.
    const noPin = run(
      makeRoom(players(), { phase: 'NIGHT', round: 1, nightQueue: ['werewolf', 'hunter'], nightStepIndex: 0, tableRules: rules }),
      { type: 'WOLF_TARGET', playerId: 'h' },
      next,
      next
    );
    expect(noPin.phase).toBe('DAWN_RESOLVE');
    expect(noPin.pendingResolutions[0]).toEqual({ type: 'HUNTER_SHOT', playerId: 'h' });

    // Pinned player already died earlier.
    const deadPinRoom = makeRoom(
      players().map((p) => (p.id === 'v1' ? { ...p, alive: false } : p)),
      { phase: 'DAY_DEBATE', round: 2, hunterAimId: 'v1', tableRules: rules }
    );
    const deadPin = run(deadPinRoom, { type: 'LYNCH_PLAYER', playerId: 'h' });
    expect(deadPin.phase).toBe('DAWN_RESOLVE');
    expect(deadPin.pendingResolutions[0]).toEqual({ type: 'HUNTER_SHOT', playerId: 'h' });

    // Pinned player is poisoned the exact same night the Hunter dies.
    const sameNightRoom = makeRoom(players(), {
      phase: 'NIGHT',
      round: 1,
      nightQueue: ['werewolf', 'hunter', 'witch'],
      nightStepIndex: 0,
      tableRules: rules,
    });
    const sameNight = run(
      sameNightRoom,
      { type: 'WOLF_TARGET', playerId: 'h' },
      next,
      { type: 'HUNTER_AIM', playerId: 'v1' },
      next,
      { type: 'WITCH_SET_POISON', playerId: 'v1' },
      next
    );
    expect(alive(sameNight, 'h')).toBe(false);
    expect(alive(sameNight, 'v1')).toBe(false);
    expect(sameNight.phase).toBe('DAWN_RESOLVE');
    expect(sameNight.pendingResolutions[0]).toEqual({ type: 'HUNTER_SHOT', playerId: 'h' });
  });

  it('respects hunterShotWhen even when a living target is pinned', () => {
    const poisoned = run(
      makeRoom(players(), {
        phase: 'NIGHT',
        round: 1,
        nightQueue: ['hunter', 'witch'],
        nightStepIndex: 0,
        tableRules: { hunterPreAims: true, hunterShotWhen: 'notPoisoned' },
      }),
      { type: 'HUNTER_AIM', playerId: 'w1' },
      next,
      { type: 'WITCH_SET_POISON', playerId: 'h' },
      next
    );
    expect(alive(poisoned, 'h')).toBe(false);
    expect(alive(poisoned, 'w1')).toBe(true);
    expect(poisoned.phase).toBe('DAY_DEBATE');
    expect(poisoned.pendingResolutions).toEqual([]);
  });
});

describe('elderPowerLoss', () => {
  const table = (elderPowerLoss?: 'byVillage' | 'anyDeath' | 'never', phase: RoomState['phase'] = 'NIGHT', queue: NightStep[] = ['werewolf']) =>
    makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('e', 'elder'),
        seat('se', 'seer'),
        seat('h', 'hunter'),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      {
        phase,
        round: 2,
        nightQueue: queue,
        nightStepIndex: 0,
        elderWounded: true,
        tableRules: elderPowerLoss === undefined ? {} : { elderPowerLoss },
      }
    );

  it('default (byVillage) strips powers on village kill, not on second wolf attack', () => {
    const wolfKilled = run(table(), { type: 'WOLF_TARGET', playerId: 'e' }, next);
    expect(alive(wolfKilled, 'e')).toBe(false);
    expect(wolfKilled.powersLost).toBeFalsy();

    const lynched = run(table(undefined, 'DAY_DEBATE'), { type: 'LYNCH_PLAYER', playerId: 'e' });
    expect(alive(lynched, 'e')).toBe(false);
    expect(lynched.powersLost).toBe(true);
  });

  it('anyDeath strips village powers even when the wolves kill the Elder', () => {
    const wolfKilled = run(table('anyDeath'), { type: 'WOLF_TARGET', playerId: 'e' }, next);
    expect(alive(wolfKilled, 'e')).toBe(false);
    expect(wolfKilled.powersLost).toBe(true);
    expect(wolfKilled.chronicle.some((c) => c.text.includes('The Elder fell.'))).toBe(true);
    // Next night drops village powers like Seer.
    const nextNight = run(wolfKilled, { type: 'SKIP_CAPTAIN' }, { type: 'SKIP_VOTE_TO_NIGHT' });
    expect(nextNight.nightQueue).toEqual(['werewolf']);
  });

  it('never keeps village powers intact even when the village lynches the Elder', () => {
    const lynched = run(table('never', 'DAY_DEBATE'), { type: 'LYNCH_PLAYER', playerId: 'e' });
    expect(alive(lynched, 'e')).toBe(false);
    expect(lynched.powersLost).toBeFalsy();
    expect(lynched.nightQueue).toEqual(['seer', 'werewolf']);
  });
});

describe('elderSparesHunter', () => {
  const dayTable = (elderSparesHunter?: boolean, extraRules: RoomState['tableRules'] = {}) =>
    makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('e', 'elder'),
        seat('se', 'seer'),
        seat('h', 'hunter'),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      {
        phase: 'DAY_DEBATE',
        round: 2,
        powersLost: true,
        tableRules: elderSparesHunter === undefined ? extraRules : { elderSparesHunter, ...extraRules },
      }
    );

  it('default (false) strips the Hunter shot and pre-aim step when powers are lost', () => {
    const s = run(dayTable(), { type: 'LYNCH_PLAYER', playerId: 'h' });
    expect(s.pendingResolutions).toEqual([]);
    expect(s.phase).toBe('NIGHT');

    const players = dayTable(false, { hunterPreAims: true }).players.filter((p) => !p.isHost);
    expect(buildNightQueue(players, 2, true, false, { hunterPreAims: true, elderSparesHunter: false })).toEqual([
      'werewolf',
    ]);
  });

  it('true lets the Hunter shoot and pre-aim even after powers are lost, while Seer still loses power', () => {
    const s = run(dayTable(true), { type: 'LYNCH_PLAYER', playerId: 'h' });
    expect(s.phase).toBe('DAWN_RESOLVE');
    expect(s.pendingResolutions[0]).toEqual({ type: 'HUNTER_SHOT', playerId: 'h' });

    // With hunterPreAims + elderSparesHunter, Seer is dropped from the night queue but Hunter stays and can aim.
    const rules = { elderSparesHunter: true, hunterPreAims: true };
    const night = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('se', 'seer'),
        seat('h', 'hunter'),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      {
        phase: 'NIGHT',
        round: 2,
        powersLost: true,
        nightQueue: buildNightQueue(
          [seat('w1', 'werewolf'), seat('se', 'seer'), seat('h', 'hunter'), seat('v1', 'villager')],
          2,
          true,
          false,
          rules
        ),
        nightStepIndex: 0,
        tableRules: rules,
      }
    );
    expect(night.nightQueue).toEqual(['werewolf', 'hunter']);
    expect(applyGmAction(night, { type: 'SEER_INSPECT', playerId: 'v1' }).error).toMatch(/lost their power/);

    const dawn = run(night, { type: 'WOLF_TARGET', playerId: 'h' }, next, { type: 'HUNTER_AIM', playerId: 'v1' }, next);
    expect(alive(dawn, 'h')).toBe(false);
    expect(alive(dawn, 'v1')).toBe(false);
    expect(dawn.phase).toBe('DAY_DEBATE');
  });
});

describe('lastWords', () => {
  const players = () => [
    seat('w1', 'werewolf', { name: 'Wolf' }),
    seat('v1', 'villager', { name: 'An' }),
    seat('v2', 'villager', { name: 'Binh' }),
    seat('v3', 'villager', { name: 'Chi' }),
    seat('v4', 'villager', { name: 'Dung' }),
  ];

  it('default (off) never flags last words on Dawn 1 or after a lynch', () => {
    const night1 = makeRoom(players(), { phase: 'NIGHT', round: 1, nightQueue: ['werewolf'], nightStepIndex: 0 });
    const day1 = run(night1, { type: 'WOLF_TARGET', playerId: 'v1' }, next);
    expect(projectStateFor(day1, 'gm').gmState!.lastWordsIds).toEqual([]);
    expect(projectStateFor(day1, 'v1').playerView!.myLastWords).toBe(false);

    const afterLynch = run(day1, { type: 'LYNCH_PLAYER', playerId: 'v2' });
    expect(projectStateFor(afterLynch, 'gm').gmState!.lastWordsIds).toEqual([]);
    expect(projectStateFor(afterLynch, 'v2').playerView!.myLastWords).toBe(false);
  });

  it('lynched flags only the lynched player and clears once the next night advances', () => {
    const rules = { lastWords: 'lynched' as const };
    const night1 = makeRoom(players(), {
      phase: 'NIGHT',
      round: 1,
      nightQueue: ['werewolf'],
      nightStepIndex: 0,
      tableRules: rules,
    });
    const day1 = run(night1, { type: 'WOLF_TARGET', playerId: 'v1' }, next);
    expect(projectStateFor(day1, 'gm').gmState!.lastWordsIds).toEqual([]);
    expect(projectStateFor(day1, 'v1').playerView!.myLastWords).toBe(false);

    const afterLynch = run(day1, { type: 'LYNCH_PLAYER', playerId: 'v2' });
    expect(afterLynch.phase).toBe('NIGHT');
    expect(projectStateFor(afterLynch, 'gm').gmState!.lastWordsIds).toEqual(['v2']);
    expect(projectStateFor(afterLynch, 'v2').playerView!.myLastWords).toBe(true);
    expect(projectStateFor(afterLynch, 'v3').playerView!.myLastWords).toBe(false);

    // Advancing the night clears last words.
    const day2 = run(afterLynch, { type: 'WOLF_TARGET', playerId: 'v3' }, next);
    expect(projectStateFor(day2, 'gm').gmState!.lastWordsIds).toEqual([]);
    expect(projectStateFor(day2, 'v2').playerView!.myLastWords).toBe(false);
    expect(projectStateFor(day2, 'v3').playerView!.myLastWords).toBe(false);
  });

  it('lynchedAndNight1 flags Night 1 victims and lynched players, but not Night 2 victims or skipped votes', () => {
    const rules = { lastWords: 'lynchedAndNight1' as const };
    const night1 = makeRoom(players(), {
      phase: 'NIGHT',
      round: 1,
      nightQueue: ['werewolf'],
      nightStepIndex: 0,
      tableRules: rules,
    });
    const day1 = run(night1, { type: 'WOLF_TARGET', playerId: 'v1' }, next);
    expect(projectStateFor(day1, 'gm').gmState!.lastWordsIds).toEqual(['v1']);
    expect(projectStateFor(day1, 'v1').playerView!.myLastWords).toBe(true);
    expect(projectStateFor(day1, 'v2').playerView!.myLastWords).toBe(false);

    // Skipping the vote clears Night 1 last words.
    const night2 = run(day1, { type: 'SKIP_VOTE_TO_NIGHT' });
    expect(projectStateFor(night2, 'gm').gmState!.lastWordsIds).toEqual([]);
    expect(projectStateFor(night2, 'v1').playerView!.myLastWords).toBe(false);

    // Night 2 victim does NOT get last words.
    const day2 = run(night2, { type: 'WOLF_TARGET', playerId: 'v2' }, next);
    expect(projectStateFor(day2, 'gm').gmState!.lastWordsIds).toEqual([]);
    expect(projectStateFor(day2, 'v2').playerView!.myLastWords).toBe(false);

    // Day 2 lynch DOES get last words.
    const afterLynch = run(day2, { type: 'LYNCH_PLAYER', playerId: 'v3' });
    expect(projectStateFor(afterLynch, 'gm').gmState!.lastWordsIds).toEqual(['v3']);
    expect(projectStateFor(afterLynch, 'v3').playerView!.myLastWords).toBe(true);
  });

  it('clears last words when the lynch ends the game', () => {
    const day = makeRoom([seat('w1', 'werewolf'), seat('v1', 'villager'), seat('v2', 'villager')], {
      phase: 'DAY_DEBATE',
      round: 1,
      tableRules: { lastWords: 'lynched' },
    });
    const ended = run(day, { type: 'LYNCH_PLAYER', playerId: 'w1' });
    expect(ended.phase).toBe('GAME_OVER');
    expect(projectStateFor(ended, 'gm').gmState!.lastWordsIds).toEqual([]);
    expect(projectStateFor(ended, 'w1').playerView!.myLastWords).toBe(false);
  });
});
