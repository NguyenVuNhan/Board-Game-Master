import { describe, expect, it } from 'vitest';
import { applyGmAction, createInitialRoomState } from '../engine';
import { fmt } from '../i18n';
import { projectStateFor } from '../projection';
import { tableRule } from '../tableRules';
import type { GmAction, Player, RoleId, RoomState } from '../types';

function seat(id: string, role: RoleId, extra: Partial<Player> = {}): Player {
  return {
    id,
    name: id,
    role,
    alive: true,
    isCaptain: false,
    loverId: null,
    connected: true,
    isHost: false,
    ...extra,
  };
}

function nightRoom(players: Player[], extra: Partial<RoomState> = {}): RoomState {
  const s = createInitialRoomState('MH-WS');
  s.hostId = 'gm';
  s.players = [seat('gm', 'villager', { isHost: true, alive: false }), ...players];
  s.phase = 'NIGHT';
  s.round = 1;
  s.nightQueue = ['werewolf', 'witch'];
  s.nightStepIndex = 0;
  return Object.assign(s, extra);
}

const run = (s: RoomState, ...actions: GmAction[]) =>
  actions.reduce((acc, a) => {
    const r = applyGmAction(acc, a);
    if (r.error) throw new Error(r.error);
    return r.nextState;
  }, s);

const finishNight = (s: RoomState) => {
  let cur = s;
  while (cur.phase === 'NIGHT') {
    cur = run(cur, { type: 'NEXT_NIGHT_STEP' });
  }
  return cur;
};

describe('seerSees table rule', () => {
  const players = () => [
    seat('w1', 'werewolf', { name: 'W1' }),
    seat('bbw', 'big_bad_wolf', { name: 'Bbw' }),
    seat('se', 'seer', { name: 'Se' }),
    seat('wi', 'witch', { name: 'Wi' }),
    seat('v1', 'villager', { name: 'V1', wolfSide: true }),
    seat('v2', 'villager', { name: 'V2' }),
  ];

  it('default ("card") logs the exact role card even for a wolf-side villager', () => {
    const s0 = nightRoom(players(), { nightQueue: ['seer', 'werewolf'] });
    expect(tableRule(s0, 'seerSees')).toBe('card');

    const inspectedWitch = run(s0, { type: 'SEER_INSPECT', playerId: 'wi' }, { type: 'NEXT_NIGHT_STEP' });
    expect(inspectedWitch.chronicle.at(-1)?.text).toBe('Seer inspected Wi (Witch).');

    const inspectedInfected = run(s0, { type: 'SEER_INSPECT', playerId: 'v1' }, { type: 'NEXT_NIGHT_STEP' });
    expect(inspectedInfected.chronicle.at(-1)?.text).toBe('Seer inspected V1 (Simple Villager).');
  });

  it('"team" logs only Werewolf or Not a werewolf using isWolf (including wolfSide and pack roles)', () => {
    const base = () => nightRoom(players(), { nightQueue: ['seer', 'werewolf'], tableRules: { seerSees: 'team' } });

    const sWolf = run(base(), { type: 'SEER_INSPECT', playerId: 'w1' }, { type: 'NEXT_NIGHT_STEP' });
    expect(sWolf.chronicle.at(-1)?.text).toBe('Seer inspected W1 (Werewolf).');
    expect(fmt(sWolf.chronicle.at(-1)!.msg!, 'vi')).toContain('Ma Sói');

    const sBigBad = run(base(), { type: 'SEER_INSPECT', playerId: 'bbw' }, { type: 'NEXT_NIGHT_STEP' });
    expect(sBigBad.chronicle.at(-1)?.text).toBe('Seer inspected Bbw (Werewolf).');

    const sInfected = run(base(), { type: 'SEER_INSPECT', playerId: 'v1' }, { type: 'NEXT_NIGHT_STEP' });
    expect(sInfected.chronicle.at(-1)?.text).toBe('Seer inspected V1 (Werewolf).');

    const sWitch = run(base(), { type: 'SEER_INSPECT', playerId: 'wi' }, { type: 'NEXT_NIGHT_STEP' });
    expect(sWitch.chronicle.at(-1)?.text).toBe('Seer inspected Wi (Not a werewolf).');
    expect(fmt(sWitch.chronicle.at(-1)!.msg!, 'vi')).toContain('Không phải Ma Sói');
    expect(fmt(sWitch.chronicle.at(-1)!.msg!, 'vi')).not.toContain('{');
  });
});

describe('witchSelfHeal table rule', () => {
  const players = () => [
    seat('w1', 'werewolf'),
    seat('wi', 'witch'),
    seat('v1', 'villager'),
    seat('v2', 'villager'),
  ];

  it('default ("any") allows the Witch to heal herself on Night 1 and later nights', () => {
    const n1 = nightRoom(players(), { round: 1 });
    expect(tableRule(n1, 'witchSelfHeal')).toBe('any');
    const dawn1 = finishNight(run(n1, { type: 'WOLF_TARGET', playerId: 'wi' }, { type: 'WITCH_TOGGLE_HEAL' }));
    expect(dawn1.players.find((p) => p.id === 'wi')!.alive).toBe(true);
    expect(dawn1.witchPotions.healUsed).toBe(true);

    const n2 = nightRoom(players(), { round: 2 });
    const dawn2 = finishNight(run(n2, { type: 'WOLF_TARGET', playerId: 'wi' }, { type: 'WITCH_TOGGLE_HEAL' }));
    expect(dawn2.players.find((p) => p.id === 'wi')!.alive).toBe(true);
    expect(dawn2.witchPotions.healUsed).toBe(true);
  });

  it('"night1" allows self-heal on Night 1, refuses on Night 2+, and still allows healing others', () => {
    const n1 = nightRoom(players(), { round: 1, tableRules: { witchSelfHeal: 'night1' } });
    const dawn1 = finishNight(run(n1, { type: 'WOLF_TARGET', playerId: 'wi' }, { type: 'WITCH_TOGGLE_HEAL' }));
    expect(dawn1.players.find((p) => p.id === 'wi')!.alive).toBe(true);
    expect(dawn1.witchPotions.healUsed).toBe(true);

    const n2 = run(
      nightRoom(players(), { round: 2, tableRules: { witchSelfHeal: 'night1' } }),
      { type: 'WOLF_TARGET', playerId: 'wi' }
    );
    const refused = applyGmAction(n2, { type: 'WITCH_TOGGLE_HEAL' });
    expect(refused.error).toBeTruthy();
    expect(refused.nextState).toBe(n2);
    const dawn2 = finishNight(n2);
    expect(dawn2.players.find((p) => p.id === 'wi')!.alive).toBe(false);
    expect(dawn2.witchPotions.healUsed).toBe(false);

    const n2Other = nightRoom(players(), { round: 2, tableRules: { witchSelfHeal: 'night1' } });
    const dawnOther = finishNight(run(n2Other, { type: 'WOLF_TARGET', playerId: 'v1' }, { type: 'WITCH_TOGGLE_HEAL' }));
    expect(dawnOther.players.find((p) => p.id === 'v1')!.alive).toBe(true);
    expect(dawnOther.witchPotions.healUsed).toBe(true);
  });

  it('"never" refuses self-heal even on Night 1, while still allowing healing another player', () => {
    const n1 = run(
      nightRoom(players(), { round: 1, tableRules: { witchSelfHeal: 'never' } }),
      { type: 'WOLF_TARGET', playerId: 'wi' }
    );
    const refused = applyGmAction(n1, { type: 'WITCH_TOGGLE_HEAL' });
    expect(refused.error).toBeTruthy();
    expect(refused.nextState).toBe(n1);
    const dawn1 = finishNight(n1);
    expect(dawn1.players.find((p) => p.id === 'wi')!.alive).toBe(false);

    const n1Other = nightRoom(players(), { round: 1, tableRules: { witchSelfHeal: 'never' } });
    const dawnOther = finishNight(run(n1Other, { type: 'WOLF_TARGET', playerId: 'v1' }, { type: 'WITCH_TOGGLE_HEAL' }));
    expect(dawnOther.players.find((p) => p.id === 'v1')!.alive).toBe(true);
    expect(dawnOther.witchPotions.healUsed).toBe(true);
  });
});

describe('witchOnePotionPerNight table rule', () => {
  const players = () => [
    seat('w1', 'werewolf'),
    seat('wi', 'witch'),
    seat('v1', 'villager'),
    seat('v2', 'villager'),
    seat('v3', 'villager'),
  ];

  it('default (false) allows both heal and poison on the same night', () => {
    const s0 = nightRoom(players());
    expect(tableRule(s0, 'witchOnePotionPerNight')).toBe(false);
    const dawn = finishNight(
      run(
        s0,
        { type: 'WOLF_TARGET', playerId: 'v1' },
        { type: 'WITCH_TOGGLE_HEAL' },
        { type: 'WITCH_SET_POISON', playerId: 'v2' }
      )
    );
    expect(dawn.players.find((p) => p.id === 'v1')!.alive).toBe(true);
    expect(dawn.players.find((p) => p.id === 'v2')!.alive).toBe(false);
    expect(dawn.witchPotions).toEqual({ healUsed: true, poisonUsed: true });
  });

  it('true makes heal and poison mutually exclusive in the same night, while letting GM undo and switch', () => {
    const base = run(
      nightRoom(players(), { tableRules: { witchOnePotionPerNight: true } }),
      { type: 'WOLF_TARGET', playerId: 'v1' }
    );

    // Heal first -> poison is refused until heal is toggled off.
    const healed = run(base, { type: 'WITCH_TOGGLE_HEAL' });
    const poisonRefused = applyGmAction(healed, { type: 'WITCH_SET_POISON', playerId: 'v2' });
    expect(poisonRefused.error).toBeTruthy();
    expect(poisonRefused.nextState).toBe(healed);

    const switchedToPoison = run(healed, { type: 'WITCH_TOGGLE_HEAL' }, { type: 'WITCH_SET_POISON', playerId: 'v2' });
    expect(switchedToPoison.pendingNight.witchHealed).toBe(false);
    expect(switchedToPoison.pendingNight.witchPoisonId).toBe('v2');

    // Poison first -> heal is refused until poison is cleared.
    const healRefused = applyGmAction(switchedToPoison, { type: 'WITCH_TOGGLE_HEAL' });
    expect(healRefused.error).toBeTruthy();
    expect(healRefused.nextState).toBe(switchedToPoison);

    const switchedToHeal = run(
      switchedToPoison,
      { type: 'WITCH_SET_POISON', playerId: null },
      { type: 'WITCH_TOGGLE_HEAL' }
    );
    expect(switchedToHeal.pendingNight.witchHealed).toBe(true);
    expect(switchedToHeal.pendingNight.witchPoisonId).toBeNull();

    // After healing on Night 1, poison is still usable on Night 2.
    const day1 = finishNight(switchedToHeal);
    expect(day1.witchPotions).toEqual({ healUsed: true, poisonUsed: false });
    const night2 = run(day1, { type: 'SKIP_VOTE_TO_NIGHT' });
    const dawn2 = finishNight(
      run(night2, { type: 'WOLF_TARGET', playerId: 'v1' }, { type: 'WITCH_SET_POISON', playerId: 'v2' })
    );
    expect(dawn2.players.find((p) => p.id === 'v1')!.alive).toBe(false);
    expect(dawn2.players.find((p) => p.id === 'v2')!.alive).toBe(false);
    expect(dawn2.witchPotions).toEqual({ healUsed: true, poisonUsed: true });
  });
});

describe('witchSeesVictim table rule', () => {
  const players = () => [
    seat('w1', 'werewolf'),
    seat('wi', 'witch'),
    seat('v1', 'villager'),
    seat('v2', 'villager'),
  ];

  it('default ("always") keeps standard Witch engine behaviour', () => {
    const s0 = nightRoom(players());
    expect(tableRule(s0, 'witchSeesVictim')).toBe('always');
    const dawn = finishNight(run(s0, { type: 'WOLF_TARGET', playerId: 'v1' }, { type: 'WITCH_TOGGLE_HEAL' }));
    expect(dawn.players.find((p) => p.id === 'v1')!.alive).toBe(true);
    expect(dawn.witchPotions.healUsed).toBe(true);
  });

  it('"whileHeal" and "never" leave engine behaviour unchanged and project the rule to the GM', () => {
    for (const mode of ['whileHeal', 'never'] as const) {
      const s0 = nightRoom(players(), { tableRules: { witchSeesVictim: mode } });
      expect(projectStateFor(s0, 'gm').tableRules.witchSeesVictim).toBe(mode);
      const dawn = finishNight(
        run(
          s0,
          { type: 'WOLF_TARGET', playerId: 'v1' },
          { type: 'WITCH_TOGGLE_HEAL' },
          { type: 'WITCH_SET_POISON', playerId: 'v2' }
        )
      );
      expect(dawn.players.find((p) => p.id === 'v1')!.alive).toBe(true);
      expect(dawn.players.find((p) => p.id === 'v2')!.alive).toBe(false);
      expect(dawn.witchPotions).toEqual({ healUsed: true, poisonUsed: true });
    }
  });
});

describe('witchCanHealCaughtLittleGirl table rule', () => {
  const players = () => [
    seat('w1', 'werewolf'),
    seat('lg', 'little_girl', { name: 'Linh' }),
    seat('wi', 'witch'),
    seat('v1', 'villager'),
    seat('v2', 'villager'),
  ];

  it('default (true) allows the Witch to heal a Little Girl caught peeking', () => {
    const s0 = nightRoom(players());
    expect(tableRule(s0, 'witchCanHealCaughtLittleGirl')).toBe(true);
    const dawn = finishNight(run(s0, { type: 'TOGGLE_LITTLE_GIRL_CAUGHT' }, { type: 'WITCH_TOGGLE_HEAL' }));
    expect(dawn.players.find((p) => p.id === 'lg')!.alive).toBe(true);
    expect(dawn.witchPotions.healUsed).toBe(true);
  });

  it('false refuses healing a caught Little Girl, while still allowing healing a normally bitten Little Girl', () => {
    const caught = run(
      nightRoom(players(), { tableRules: { witchCanHealCaughtLittleGirl: false } }),
      { type: 'TOGGLE_LITTLE_GIRL_CAUGHT' }
    );
    const refused = applyGmAction(caught, { type: 'WITCH_TOGGLE_HEAL' });
    expect(refused.error).toBeTruthy();
    expect(refused.nextState).toBe(caught);
    const dawnCaught = finishNight(caught);
    expect(dawnCaught.players.find((p) => p.id === 'lg')!.alive).toBe(false);
    expect(dawnCaught.witchPotions.healUsed).toBe(false);
    expect(dawnCaught.dawnSummary[0]).toContain('caught peeking at the Werewolves');

    const normalBite = nightRoom(players(), { tableRules: { witchCanHealCaughtLittleGirl: false } });
    const dawnNormal = finishNight(
      run(normalBite, { type: 'WOLF_TARGET', playerId: 'lg' }, { type: 'WITCH_TOGGLE_HEAL' })
    );
    expect(dawnNormal.players.find((p) => p.id === 'lg')!.alive).toBe(true);
    expect(dawnNormal.witchPotions.healUsed).toBe(true);
  });
});

describe('doubleSaveKills table rule', () => {
  const players = (extraV1: Partial<Player> = {}, extraV2: Partial<Player> = {}) => [
    seat('w1', 'werewolf'),
    seat('d', 'defender'),
    seat('wi', 'witch'),
    seat('lg', 'little_girl'),
    seat('v1', 'villager', { name: 'An', ...extraV1 }),
    seat('v2', 'villager', { name: 'Binh', ...extraV2 }),
  ];

  it('default (false) blocks the Witch from healing a Defender-shielded victim and keeps them alive', () => {
    const s0 = nightRoom(players(), { nightQueue: ['defender', 'werewolf', 'witch'] });
    expect(tableRule(s0, 'doubleSaveKills')).toBe(false);
    const s1 = run(s0, { type: 'DEFENDER_PROTECT', playerId: 'v1' }, { type: 'WOLF_TARGET', playerId: 'v1' });
    const refused = applyGmAction(s1, { type: 'WITCH_TOGGLE_HEAL' });
    expect(refused.error).toBeTruthy();
    expect(refused.nextState).toBe(s1);

    const dawn = finishNight(s1);
    expect(dawn.players.find((p) => p.id === 'v1')!.alive).toBe(true);
    expect(dawn.witchPotions.healUsed).toBe(false);
  });

  it('true allows the heal, kills a victim both shielded and healed at dawn, and spends the heal potion', () => {
    const s0 = nightRoom(players(), {
      nightQueue: ['defender', 'werewolf', 'witch'],
      tableRules: { doubleSaveKills: true },
    });
    const dawn = finishNight(
      run(
        s0,
        { type: 'DEFENDER_PROTECT', playerId: 'v1' },
        { type: 'WOLF_TARGET', playerId: 'v1' },
        { type: 'WITCH_TOGGLE_HEAL' }
      )
    );
    expect(dawn.players.find((p) => p.id === 'v1')!.alive).toBe(false);
    expect(dawn.witchPotions.healUsed).toBe(true);
    expect(dawn.dawnSummary[0]).toContain('saved twice and could not survive it');
    expect(fmt(dawn.dawnMsgs![0], 'vi')).toContain('được cứu hai lần');
    expect(fmt(dawn.dawnMsgs![0], 'vi')).not.toContain('{');
  });

  it('true keeps the victim alive when only one of Defender or Witch saves them, or on a caught Little Girl', () => {
    const base = () =>
      nightRoom(players(), {
        nightQueue: ['defender', 'werewolf', 'witch'],
        tableRules: { doubleSaveKills: true },
      });

    // Only Defender protects v1 -> v1 lives.
    const onlyShield = finishNight(
      run(base(), { type: 'DEFENDER_PROTECT', playerId: 'v1' }, { type: 'WOLF_TARGET', playerId: 'v1' })
    );
    expect(onlyShield.players.find((p) => p.id === 'v1')!.alive).toBe(true);
    expect(onlyShield.witchPotions.healUsed).toBe(false);

    // Defender protects v2, Witch heals v1 -> v1 lives.
    const differentTargets = finishNight(
      run(
        base(),
        { type: 'DEFENDER_PROTECT', playerId: 'v2' },
        { type: 'WOLF_TARGET', playerId: 'v1' },
        { type: 'WITCH_TOGGLE_HEAL' }
      )
    );
    expect(differentTargets.players.find((p) => p.id === 'v1')!.alive).toBe(true);
    expect(differentTargets.witchPotions.healUsed).toBe(true);

    // Defender shields Little Girl, but she is caught peeking -> shield does not apply, Witch save alone saves her.
    const caughtLg = finishNight(
      run(
        base(),
        { type: 'DEFENDER_PROTECT', playerId: 'lg' },
        { type: 'TOGGLE_LITTLE_GIRL_CAUGHT' },
        { type: 'WITCH_TOGGLE_HEAL' }
      )
    );
    expect(caughtLg.players.find((p) => p.id === 'lg')!.alive).toBe(true);
    expect(caughtLg.witchPotions.healUsed).toBe(true);
  });

  it('true triggers death chains (such as Lover heartbreak) when double-save kills a victim', () => {
    const s0 = nightRoom(players({ loverId: 'v2' }, { loverId: 'v1' }), {
      nightQueue: ['defender', 'werewolf', 'witch'],
      tableRules: { doubleSaveKills: true },
    });
    const dawn = finishNight(
      run(
        s0,
        { type: 'DEFENDER_PROTECT', playerId: 'v1' },
        { type: 'WOLF_TARGET', playerId: 'v1' },
        { type: 'WITCH_TOGGLE_HEAL' }
      )
    );
    expect(dawn.players.find((p) => p.id === 'v1')!.alive).toBe(false);
    expect(dawn.players.find((p) => p.id === 'v2')!.alive).toBe(false);
    expect(dawn.witchPotions.healUsed).toBe(true);
  });
});
