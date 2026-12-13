import { describe, expect, it } from 'vitest';
import { applyGmAction, buildNightQueue, createInitialRoomState, hasOwnPower } from '../engine';
import type { GmAction, NightStep, Player, RoleId, RoomState } from '../types';

function seat(id: string, role: RoleId, extra: Partial<Player> = {}): Player {
  return { id, name: id, role, alive: true, isCaptain: false, loverId: null, connected: true, isHost: false, ...extra };
}

function makeRoom(players: Player[], extra: Partial<RoomState> = {}): RoomState {
  const s = createInitialRoomState('MH-WLF');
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
const get = (s: RoomState, id: string) => s.players.find((p) => p.id === id)!;

describe('wolvesAutoWinAtParity', () => {
  it('default (false): does not auto-win at parity; DECLARE_WOLF_WIN still works', () => {
    const s0 = makeRoom(
      [seat('w1', 'werewolf'), seat('w2', 'werewolf'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')],
      { phase: 'DAY_DEBATE', round: 2 }
    );
    const afterLynch = run(s0, { type: 'LYNCH_PLAYER', playerId: 'v3' });
    expect(afterLynch.phase).toBe('NIGHT');
    expect(afterLynch.winner).toBeNull();

    const called = run(afterLynch, { type: 'DECLARE_WOLF_WIN' });
    expect(called.phase).toBe('GAME_OVER');
    expect(called.winner?.team).toBe('WEREWOLF');
  });

  it('auto-wins for Werewolves at parity after a day lynch or dawn kill', () => {
    const day = makeRoom(
      [seat('w1', 'werewolf'), seat('w2', 'werewolf'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')],
      { phase: 'DAY_DEBATE', round: 2, tableRules: { wolvesAutoWinAtParity: true } }
    );
    const afterLynch = run(day, { type: 'LYNCH_PLAYER', playerId: 'v3' });
    expect(afterLynch.phase).toBe('GAME_OVER');
    expect(afterLynch.winner?.team).toBe('WEREWOLF');

    const night = makeRoom(
      [seat('w1', 'werewolf'), seat('w2', 'werewolf'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')],
      { phase: 'NIGHT', round: 2, nightQueue: ['werewolf'], nightStepIndex: 0, tableRules: { wolvesAutoWinAtParity: true } }
    );
    const afterDawn = run(night, { type: 'WOLF_TARGET', playerId: 'v3' }, next);
    expect(afterDawn.phase).toBe('GAME_OVER');
    expect(afterDawn.winner?.team).toBe('WEREWOLF');
  });

  it('keeps Mixed Lovers, Piper, and White Werewolf precedence over parity', () => {
    // Mixed Lovers (1 wolf + 1 villager linked) beat parity
    const lovers = makeRoom(
      [
        seat('w1', 'werewolf', { loverId: 'v1' }),
        seat('v1', 'villager', { loverId: 'w1' }),
        seat('v2', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 3, tableRules: { wolvesAutoWinAtParity: true } }
    );
    const loversEnd = run(lovers, { type: 'LYNCH_PLAYER', playerId: 'v2' });
    expect(loversEnd.phase).toBe('GAME_OVER');
    expect(loversEnd.winner?.team).toBe('LOVERS');

    // Piper having charmed everyone else beats parity
    const piper = makeRoom(
      [
        seat('w1', 'werewolf', { charmed: true }),
        seat('p1', 'piper'),
        seat('v1', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 3, tableRules: { wolvesAutoWinAtParity: true } }
    );
    const piperEnd = run(piper, { type: 'LYNCH_PLAYER', playerId: 'v1' });
    expect(piperEnd.phase).toBe('GAME_OVER');
    expect(piperEnd.winner?.team).toBe('PIPER');

    // Living White Werewolf blocks parity win
    const white = makeRoom(
      [seat('ww', 'white_werewolf'), seat('w1', 'werewolf'), seat('v1', 'villager'), seat('v2', 'villager')],
      { phase: 'DAY_DEBATE', round: 2, tableRules: { wolvesAutoWinAtParity: true } }
    );
    const whiteContinues = run(white, { type: 'LYNCH_PLAYER', playerId: 'v2' });
    expect(whiteContinues.phase).toBe('NIGHT');
    expect(whiteContinues.winner).toBeNull();
  });

  it('waits for pendingResolutions (Hunter shot) before awarding parity win', () => {
    const s0 = makeRoom(
      [seat('w1', 'werewolf'), seat('w2', 'werewolf'), seat('h', 'hunter'), seat('v1', 'villager'), seat('v2', 'villager')],
      { phase: 'NIGHT', round: 2, nightQueue: ['werewolf'], nightStepIndex: 0, tableRules: { wolvesAutoWinAtParity: true } }
    );
    // Wolves kill Hunter -> 2 wolves vs 2 villagers, but Hunter shot is pending!
    const dawn = run(s0, { type: 'WOLF_TARGET', playerId: 'h' }, next);
    expect(dawn.phase).toBe('DAWN_RESOLVE');
    expect(dawn.winner).toBeNull();

    // If Hunter shoots a wolf -> 1 wolf vs 2 villagers -> game continues to DAY_DEBATE
    const shotWolf = run(dawn, { type: 'RESOLVE_CHAIN', targetId: 'w1' });
    expect(shotWolf.phase).toBe('DAY_DEBATE');
    expect(shotWolf.winner).toBeNull();

    // If Hunter shoots a villager instead -> 2 wolves vs 1 villager -> Werewolves win
    const shotVill = run(dawn, { type: 'RESOLVE_CHAIN', targetId: 'v1' });
    expect(shotVill.phase).toBe('GAME_OVER');
    expect(shotVill.winner?.team).toBe('WEREWOLF');
  });
});

describe('noWolfKillNight1', () => {
  it('default (false): wolves and Big Bad Wolf hunt on Night 1', () => {
    const players = [
      seat('b', 'big_bad_wolf'),
      seat('w1', 'werewolf'),
      seat('v1', 'villager'),
      seat('v2', 'villager'),
      seat('v3', 'villager'),
      seat('v4', 'villager'),
    ];
    expect(buildNightQueue(players, 1)).toEqual(['werewolf', 'big_bad_wolf']);

    const s0 = makeRoom(players, { phase: 'NIGHT', round: 1, nightQueue: ['werewolf', 'big_bad_wolf'], nightStepIndex: 0 });
    const s1 = run(s0, { type: 'WOLF_TARGET', playerId: 'v1' }, next, { type: 'BIG_BAD_TARGET', playerId: 'v2' }, next);
    expect(get(s1, 'v1').alive).toBe(false);
    expect(get(s1, 'v2').alive).toBe(false);
  });

  it('refuses WOLF_TARGET and skips Big Bad Wolf on Night 1, then hunts normally on Night 2', () => {
    const players = [
      seat('b', 'big_bad_wolf'),
      seat('w1', 'werewolf'),
      seat('v1', 'villager'),
      seat('v2', 'villager'),
      seat('v3', 'villager'),
      seat('v4', 'villager'),
    ];
    const tableRules = { noWolfKillNight1: true };
    expect(buildNightQueue(players, 1, false, false, tableRules)).toEqual(['werewolf']);

    const s0 = makeRoom(players, {
      phase: 'NIGHT',
      round: 1,
      nightQueue: buildNightQueue(players, 1, false, false, tableRules),
      nightStepIndex: 0,
      tableRules,
    });
    expect(applyGmAction(s0, { type: 'WOLF_TARGET', playerId: 'v1' }).error).toBeTruthy();
    expect(applyGmAction(s0, { type: 'BIG_BAD_TARGET', playerId: 'v2' }).error).toBeTruthy();

    // Dawn has no wolf victim
    const day1 = run(s0, next);
    expect(day1.phase).toBe('DAY_DEBATE');
    expect(day1.dawnSummary).toEqual([]);
    expect(day1.players.filter((p) => !p.isHost && p.alive)).toHaveLength(6);

    // Night 2 includes Big Bad Wolf and allows both kills
    const night2 = run(day1, { type: 'SKIP_VOTE_TO_NIGHT' });
    expect(night2.round).toBe(2);
    expect(night2.nightQueue).toEqual(['werewolf', 'big_bad_wolf']);
    const day2 = run(night2, { type: 'WOLF_TARGET', playerId: 'v1' }, next, { type: 'BIG_BAD_TARGET', playerId: 'v2' }, next);
    expect(get(day2, 'v1').alive).toBe(false);
    expect(get(day2, 'v2').alive).toBe(false);
  });
});

describe('wolvesMayBitePackmate and Nobody tonight', () => {
  it('default (false): refuses biting a packmate, and allows clearing wolfTargetId with null', () => {
    const s0 = makeRoom(
      [seat('w1', 'werewolf'), seat('w2', 'werewolf'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')],
      { phase: 'NIGHT', round: 1, nightQueue: ['werewolf'], nightStepIndex: 0 }
    );
    expect(applyGmAction(s0, { type: 'WOLF_TARGET', playerId: 'w2' }).error).toMatch(/own/);

    // Clear target with Nobody tonight (playerId: null)
    const targeted = run(s0, { type: 'WOLF_TARGET', playerId: 'v1' });
    expect(targeted.pendingNight.wolfTargetId).toBe('v1');
    const cleared = run(targeted, { type: 'WOLF_TARGET', playerId: null });
    expect(cleared.pendingNight.wolfTargetId).toBeNull();
    const dawn = run(cleared, next);
    expect(dawn.phase).toBe('DAY_DEBATE');
    expect(get(dawn, 'v1').alive).toBe(true);
    expect(dawn.dawnSummary).toEqual([]);
  });

  it('allows biting a packmate when enabled, can be healed by Witch, and blocks infecting a wolf', () => {
    const s0 = makeRoom(
      [
        seat('f', 'accursed_wolf_father'),
        seat('w2', 'werewolf'),
        seat('wi', 'witch'),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      {
        phase: 'NIGHT',
        round: 2,
        nightQueue: ['werewolf', 'witch'],
        nightStepIndex: 0,
        tableRules: { wolvesMayBitePackmate: true },
      }
    );

    const bitten = run(s0, { type: 'WOLF_TARGET', playerId: 'w2' });
    expect(bitten.pendingNight.wolfTargetId).toBe('w2');
    expect(applyGmAction(bitten, { type: 'FATHER_TOGGLE_INFECT' }).error).toBeTruthy();

    // Without Witch heal, the packmate dies and packLost is marked
    const died = run(bitten, next, next);
    expect(get(died, 'w2').alive).toBe(false);
    expect(died.packLost).toBe(true);

    // With Witch heal, the packmate survives
    const healed = run(bitten, next, { type: 'WITCH_TOGGLE_HEAL' }, next);
    expect(get(healed, 'w2').alive).toBe(true);
    expect(healed.witchPotions.healUsed).toBe(true);
  });
});

describe('wolfSelfDestruct', () => {
  it('default (false): refuses WOLF_SELF_DESTRUCT', () => {
    const s0 = makeRoom(
      [seat('w1', 'werewolf'), seat('w2', 'werewolf'), seat('v1', 'villager'), seat('v2', 'villager')],
      { phase: 'DAY_DEBATE', round: 1 }
    );
    const res = applyGmAction(s0, { type: 'WOLF_SELF_DESTRUCT', playerId: 'w1' });
    expect(res.error).toBeTruthy();
    expect(res.nextState).toBe(s0);
  });

  it('kills the wolf, cancels judgeArmed, skips voting, and jumps to night (refusing non-wolves)', () => {
    const s0 = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('w2', 'werewolf'),
        seat('j', 'stuttering_judge'),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 1, judgeArmed: true, tableRules: { wolfSelfDestruct: true } }
    );

    expect(applyGmAction(s0, { type: 'WOLF_SELF_DESTRUCT', playerId: 'v1' }).error).toBeTruthy();

    const after = run(s0, { type: 'WOLF_SELF_DESTRUCT', playerId: 'w1' });
    expect(get(after, 'w1').alive).toBe(false);
    expect(get(after, 'w1').revealed).toBe(true);
    expect(after.packLost).toBe(true);
    expect(after.judgeArmed).toBe(false);
    expect(after.judgeUsed).toBeUndefined();
    expect(after.phase).toBe('NIGHT');
    expect(after.round).toBe(2);
  });

  it('resolves Lover and Captain chains before night falls, and ends game if last wolf', () => {
    const chain = makeRoom(
      [
        seat('w1', 'werewolf', { isCaptain: true, loverId: 'v1' }),
        seat('w2', 'werewolf'),
        seat('v1', 'villager', { loverId: 'w1' }),
        seat('v2', 'villager'),
        seat('v3', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { wolfSelfDestruct: true } }
    );
    const mid = run(chain, { type: 'WOLF_SELF_DESTRUCT', playerId: 'w1' });
    expect(mid.phase).toBe('DAWN_RESOLVE');
    expect(mid.chainOrigin).toBe('DAY');
    expect(get(mid, 'v1').alive).toBe(false);
    expect(mid.pendingResolutions).toEqual([{ type: 'CAPTAIN_SUCCESSION', playerId: 'w1' }]);

    const night = run(mid, { type: 'RESOLVE_CHAIN', targetId: 'v2' });
    expect(night.phase).toBe('NIGHT');
    expect(night.round).toBe(2);
    expect(get(night, 'v2').isCaptain).toBe(true);

    // Last wolf self-destructing gives Village victory
    const lastWolf = makeRoom(
      [seat('w1', 'werewolf'), seat('v1', 'villager'), seat('v2', 'villager')],
      { phase: 'DAY_DEBATE', round: 2, tableRules: { wolfSelfDestruct: true } }
    );
    const over = run(lastWolf, { type: 'WOLF_SELF_DESTRUCT', playerId: 'w1' });
    expect(over.phase).toBe('GAME_OVER');
    expect(over.winner?.team).toBe('VILLAGER');
  });
});

describe('infectedKeepsPower', () => {
  it('default (true): infected Seer, Witch, and Hunter keep their powers', () => {
    const s0 = makeRoom(
      [
        seat('f', 'accursed_wolf_father'),
        seat('s', 'seer'),
        seat('wi', 'witch', { wolfSide: true }),
        seat('h', 'hunter', { wolfSide: true }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      { phase: 'NIGHT', round: 1, nightQueue: ['werewolf'], nightStepIndex: 0 }
    );
    const day1 = run(s0, { type: 'WOLF_TARGET', playerId: 's' }, { type: 'FATHER_TOGGLE_INFECT' }, next);
    expect(get(day1, 's').wolfSide).toBe(true);
    expect(hasOwnPower(day1, get(day1, 's'))).toBe(true);

    const night2 = run(day1, { type: 'SKIP_VOTE_TO_NIGHT' });
    expect(night2.nightQueue).toEqual(['seer', 'werewolf', 'witch']);
    expect(applyGmAction(night2, { type: 'SEER_INSPECT', playerId: 'v1' }).error).toBeUndefined();
    expect(applyGmAction(night2, { type: 'WITCH_SET_POISON', playerId: 'v1' }).error).toBeUndefined();

    // Infected Hunter still shoots on death
    const hunterShot = run(day1, { type: 'LYNCH_PLAYER', playerId: 'h' });
    expect(hunterShot.phase).toBe('DAWN_RESOLVE');
    expect(hunterShot.pendingResolutions).toEqual([{ type: 'HUNTER_SHOT', playerId: 'h' }]);
  });

  it('when false: infected player loses night step, Witch/Seer actions, and Hunter shot', () => {
    const tableRules = { infectedKeepsPower: false };
    const s0 = makeRoom(
      [
        seat('f', 'accursed_wolf_father'),
        seat('s', 'seer'),
        seat('wi', 'witch', { wolfSide: true }),
        seat('h', 'hunter', { wolfSide: true }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
        seat('v3', 'villager'),
      ],
      { phase: 'NIGHT', round: 1, nightQueue: ['werewolf'], nightStepIndex: 0, tableRules }
    );

    const day1 = run(s0, { type: 'WOLF_TARGET', playerId: 's' }, { type: 'FATHER_TOGGLE_INFECT' }, next);
    expect(get(day1, 's').wolfSide).toBe(true);
    expect(hasOwnPower(day1, get(day1, 's'))).toBe(false);

    // Infected Hunter does NOT shoot when lynched
    const afterHunterLynch = run(day1, { type: 'LYNCH_PLAYER', playerId: 'h' });
    expect(afterHunterLynch.phase).toBe('NIGHT');
    expect(afterHunterLynch.pendingResolutions).toEqual([]);

    // Night 2 queue drops infected Seer and infected Witch; only Werewolf wakes
    expect(afterHunterLynch.nightQueue).toEqual(['werewolf']);
    expect(applyGmAction(afterHunterLynch, { type: 'SEER_INSPECT', playerId: 'v1' }).error).toMatch(/lost their power/);
    expect(applyGmAction(afterHunterLynch, { type: 'WITCH_SET_POISON', playerId: 'v1' }).error).toMatch(/lost their power/);
    const withTarget = run(afterHunterLynch, { type: 'WOLF_TARGET', playerId: 'v1' });
    expect(applyGmAction(withTarget, { type: 'WITCH_TOGGLE_HEAL' }).error).toMatch(/lost their power/);
  });

  it('when false: Wolf-Hound choosing wolves can still change choice on Night 1', () => {
    const s0 = makeRoom(
      [seat('wh', 'wolf_hound'), seat('w1', 'werewolf'), seat('v1', 'villager'), seat('v2', 'villager')],
      { phase: 'NIGHT', round: 1, nightQueue: ['wolf_hound', 'werewolf'], nightStepIndex: 0, tableRules: { infectedKeepsPower: false } }
    );
    const wolfSide = run(s0, { type: 'WOLF_HOUND_CHOOSE', wolf: true });
    expect(get(wolfSide, 'wh').wolfSide).toBe(true);
    const backToVillage = run(wolfSide, { type: 'WOLF_HOUND_CHOOSE', wolf: false });
    expect(get(backToVillage, 'wh').wolfSide).toBe(false);
  });
});

describe('thiefMustTakeAnyWolf', () => {
  const thiefRoom = (spareCards: RoleId[], tableRules: RoomState['tableRules'] = {}, queue: NightStep[] = ['thief', 'werewolf']) =>
    makeRoom(
      [seat('t', 'thief'), seat('w1', 'werewolf'), seat('v1', 'villager'), seat('v2', 'villager')],
      { phase: 'NIGHT', round: 1, nightQueue: queue, nightStepIndex: 0, spareCards, tableRules }
    );

  it('default (false): Thief may skip or take non-wolf when only one spare is a wolf', () => {
    const s0 = thiefRoom(['werewolf', 'seer']);
    expect(applyGmAction(s0, next).error).toBeUndefined();
    const tookSeer = run(s0, { type: 'THIEF_SWAP', spareIndex: 1 });
    expect(get(tookSeer, 't').role).toBe('seer');

    // Both spares wolves still forces a swap
    const bothWolves = thiefRoom(['werewolf', 'werewolf']);
    expect(applyGmAction(bothWolves, next).error).toMatch(/Both spare cards/);
  });

  it('when true: forces taking a wolf whenever at least one spare is a wolf (including expansion wolves)', () => {
    const s0 = thiefRoom(['werewolf', 'seer'], { thiefMustTakeAnyWolf: true });
    expect(applyGmAction(s0, next).error).toMatch(/must take a Werewolf/);
    expect(applyGmAction(s0, { type: 'THIEF_SWAP', spareIndex: 1 }).error).toMatch(/must take a Werewolf/);

    const swapped = run(s0, { type: 'THIEF_SWAP', spareIndex: 0 });
    expect(get(swapped, 't').role).toBe('werewolf');
    expect(applyGmAction(swapped, next).error).toBeUndefined();

    // Works for expansion wolf cards too (e.g. Big Bad Wolf)
    const exp = thiefRoom(['big_bad_wolf', 'villager'], { thiefMustTakeAnyWolf: true });
    expect(applyGmAction(exp, next).error).toMatch(/must take a Werewolf/);
    expect(applyGmAction(exp, { type: 'THIEF_SWAP', spareIndex: 1 }).error).toMatch(/must take a Werewolf/);
    const tookBbw = run(exp, { type: 'THIEF_SWAP', spareIndex: 0 });
    expect(get(tookBbw, 't').role).toBe('big_bad_wolf');

    // Still optional when neither spare is a wolf
    const noWolves = thiefRoom(['seer', 'villager'], { thiefMustTakeAnyWolf: true });
    expect(applyGmAction(noWolves, next).error).toBeUndefined();
    expect(applyGmAction(noWolves, { type: 'THIEF_SWAP', spareIndex: 1 }).error).toBeUndefined();
  });
});
