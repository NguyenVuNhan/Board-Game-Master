import { describe, expect, it } from 'vitest';
import { applyGmAction, createInitialRoomState } from '../engine';
import { fmt } from '../i18n';
import { projectStateFor } from '../projection';
import type { GmAction, Player, RoleId, RoomState } from '../types';

function seat(id: string, role: RoleId, extra: Partial<Player> = {}): Player {
  return { id, name: id, role, alive: true, isCaptain: false, loverId: null, connected: true, isHost: false, ...extra };
}

function makeRoom(players: Player[], extra: Partial<RoomState> = {}): RoomState {
  const s = createInitialRoomState('MH-CLD');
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

describe('cupidMayLinkSelf', () => {
  const night1 = (tableRules: RoomState['tableRules'] = {}) =>
    makeRoom(
      [
        seat('c', 'cupid', { name: 'Cupid' }),
        seat('w1', 'werewolf'),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      { phase: 'NIGHT', round: 1, nightQueue: ['cupid', 'lovers', 'werewolf'], nightStepIndex: 0, tableRules }
    );

  it('allows Cupid to link themselves by default', () => {
    const s = run(night1(), { type: 'CUPID_TOGGLE', playerId: 'c' }, { type: 'CUPID_TOGGLE', playerId: 'v1' });
    expect(s.players.find((p) => p.id === 'c')!.loverId).toBe('v1');
    expect(s.players.find((p) => p.id === 'v1')!.loverId).toBe('c');
  });

  it('refuses Cupid linking themselves when cupidMayLinkSelf is false', () => {
    const s0 = night1({ cupidMayLinkSelf: false });
    const refused = applyGmAction(s0, { type: 'CUPID_TOGGLE', playerId: 'c' });
    expect(refused.error).toBeTruthy();
    expect(refused.nextState).toBe(s0);

    const linked = run(s0, { type: 'CUPID_TOGGLE', playerId: 'v1' }, { type: 'CUPID_TOGGLE', playerId: 'v2' });
    expect(linked.players.find((p) => p.id === 'v1')!.loverId).toBe('v2');
    expect(linked.players.find((p) => p.id === 'v2')!.loverId).toBe('v1');
  });
});

describe('loversSeeRoles', () => {
  const linkedRoom = (tableRules: RoomState['tableRules'] = {}) => {
    const s0 = makeRoom(
      [
        seat('c', 'cupid'),
        seat('w1', 'werewolf', { name: 'Wolf' }),
        seat('se', 'seer', { name: 'Seer' }),
        seat('v1', 'villager', { name: 'Vill' }),
      ],
      { phase: 'NIGHT', round: 1, nightQueue: ['cupid', 'lovers', 'werewolf'], nightStepIndex: 0, tableRules }
    );
    return run(s0, { type: 'CUPID_TOGGLE', playerId: 'w1' }, { type: 'CUPID_TOGGLE', playerId: 'se' });
  };

  it('hides the partner role by default (names only)', () => {
    const s = linkedRoom();
    const wolfView = projectStateFor(s, 'w1');
    const seerView = projectStateFor(s, 'se');
    expect(wolfView.playerView?.loverPartner).toBe('Seer');
    expect(wolfView.playerView?.loverPartnerRole).toBeNull();
    expect(seerView.playerView?.loverPartner).toBe('Wolf');
    expect(seerView.playerView?.loverPartnerRole).toBeNull();
  });

  it('reveals each Lover partner role when loversSeeRoles is true, without leaking to others', () => {
    const s = linkedRoom({ loversSeeRoles: true });
    const wolfView = projectStateFor(s, 'w1');
    const seerView = projectStateFor(s, 'se');
    const outsiderView = projectStateFor(s, 'v1');

    expect(wolfView.playerView?.loverPartner).toBe('Seer');
    expect(wolfView.playerView?.loverPartnerRole).toBe('seer');
    expect(seerView.playerView?.loverPartner).toBe('Wolf');
    expect(seerView.playerView?.loverPartnerRole).toBe('werewolf');
    expect(outsiderView.playerView?.loverPartner).toBeNull();
    expect(outsiderView.playerView?.loverPartnerRole).toBeNull();
  });
});

describe('cupidWinsWithMixedLovers', () => {
  const dayWithFour = (tableRules: RoomState['tableRules'] = {}) =>
    makeRoom(
      [
        seat('c', 'cupid', { name: 'Cara' }),
        seat('w1', 'werewolf', { name: 'Wren', loverId: 'v1' }),
        seat('v1', 'villager', { name: 'Vivi', loverId: 'w1' }),
        seat('v2', 'villager', { name: 'Otto' }),
      ],
      { phase: 'DAY_DEBATE', round: 2, tableRules }
    );

  it('requires only the two mixed Lovers to survive by default', () => {
    const afterLynch = run(dayWithFour(), { type: 'LYNCH_PLAYER', playerId: 'v2' });
    expect(afterLynch.phase).toBe('NIGHT');
    expect(afterLynch.winner).toBeNull();

    // Once Cupid is also eliminated, only the two mixed Lovers remain and win.
    const afterCupidDies = run(
      afterLynch,
      { type: 'WOLF_TARGET', playerId: 'c' },
      { type: 'NEXT_NIGHT_STEP' }
    );
    expect(afterCupidDies.phase).toBe('GAME_OVER');
    expect(afterCupidDies.winner?.team).toBe('LOVERS');
    expect(afterCupidDies.winner?.reason).toBe('Wren and Vivi outlasted both Village and Pack.');
  });

  it('wins as three when only the mixed Lovers and Cupid survive', () => {
    const s = run(dayWithFour({ cupidWinsWithMixedLovers: true }), { type: 'LYNCH_PLAYER', playerId: 'v2' });
    expect(s.phase).toBe('GAME_OVER');
    expect(s.winner?.team).toBe('LOVERS');
    expect(s.winner?.reason).toContain('Wren');
    expect(s.winner?.reason).toContain('Vivi');
    expect(s.winner?.reason).toContain('Cara');
    expect(s.winner?.reasonMsg).toBeDefined();
    expect(fmt(s.winner!.reasonMsg!, 'vi')).toContain('Cara');
    expect(fmt(s.winner!.reasonMsg!, 'vi')).not.toContain('{');

    // Cupid's phone receives the rule and revealed role needed to count it as a win.
    const cupidView = projectStateFor(s, 'c');
    expect(cupidView.tableRules.cupidWinsWithMixedLovers).toBe(true);
    expect(cupidView.playerView?.roster.find((p) => p.id === 'c')?.revealedRole).toBe('cupid');
  });

  it('still names Cupid when Cupid died earlier and the mixed Lovers win', () => {
    const s0 = makeRoom(
      [
        seat('c', 'cupid', { name: 'Cara', alive: false }),
        seat('w1', 'werewolf', { name: 'Wren', loverId: 'v1' }),
        seat('v1', 'villager', { name: 'Vivi', loverId: 'w1' }),
        seat('v2', 'villager', { name: 'Otto' }),
      ],
      { phase: 'DAY_DEBATE', round: 3, tableRules: { cupidWinsWithMixedLovers: true } }
    );
    const s = run(s0, { type: 'LYNCH_PLAYER', playerId: 'v2' });
    expect(s.phase).toBe('GAME_OVER');
    expect(s.winner?.team).toBe('LOVERS');
    expect(s.winner?.reason).toContain('Cara');
    expect(fmt(s.winner!.reasonMsg!, 'vi')).toContain('Cara');
    expect(fmt(s.winner!.reasonMsg!, 'vi')).not.toContain('{');
  });

  it('does not trigger for same-team Lovers + Cupid or for a non-Cupid third survivor', () => {
    // Two wolf Lovers + Cupid: not mixed, so game continues.
    const sameTeam = makeRoom(
      [
        seat('c', 'cupid', { name: 'Cara' }),
        seat('w1', 'werewolf', { loverId: 'w2' }),
        seat('w2', 'werewolf', { loverId: 'w1' }),
        seat('v1', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 2, tableRules: { cupidWinsWithMixedLovers: true } }
    );
    const afterSameTeam = run(sameTeam, { type: 'LYNCH_PLAYER', playerId: 'v1' });
    expect(afterSameTeam.phase).toBe('NIGHT');
    expect(afterSameTeam.winner).toBeNull();

    // Mixed Lovers + non-Cupid villager: third survivor is not Cupid.
    const nonCupidThird = makeRoom(
      [
        seat('c', 'cupid', { alive: false }),
        seat('w1', 'werewolf', { loverId: 'v1' }),
        seat('v1', 'villager', { loverId: 'w1' }),
        seat('v2', 'villager'),
        seat('v3', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 2, tableRules: { cupidWinsWithMixedLovers: true } }
    );
    const afterNonCupid = run(nonCupidThird, { type: 'LYNCH_PLAYER', playerId: 'v3' });
    expect(afterNonCupid.phase).toBe('NIGHT');
    expect(afterNonCupid.winner).toBeNull();
  });

  it('does not double-name Cupid when Cupid self-linked into the mixed couple', () => {
    const selfLinked = makeRoom(
      [
        seat('c', 'cupid', { name: 'Cara', loverId: 'w1' }),
        seat('w1', 'werewolf', { name: 'Wren', loverId: 'c' }),
        seat('v1', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 2, tableRules: { cupidWinsWithMixedLovers: true } }
    );
    const s = run(selfLinked, { type: 'LYNCH_PLAYER', playerId: 'v1' });
    expect(s.phase).toBe('GAME_OVER');
    expect(s.winner?.team).toBe('LOVERS');
    expect(s.winner?.reason).toBe('Cara and Wren outlasted both Village and Pack.');
  });
});

describe('defenderMayProtectSelf', () => {
  const defenderNight = (tableRules: RoomState['tableRules'] = {}) =>
    makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('d', 'defender', { name: 'Dan' }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      { phase: 'NIGHT', round: 1, nightQueue: ['defender', 'werewolf'], nightStepIndex: 0, tableRules }
    );

  it('allows the Defender to protect themselves by default', () => {
    const dawn = run(
      defenderNight(),
      { type: 'DEFENDER_PROTECT', playerId: 'd' },
      { type: 'NEXT_NIGHT_STEP' },
      { type: 'WOLF_TARGET', playerId: 'd' },
      { type: 'NEXT_NIGHT_STEP' }
    );
    expect(dawn.phase).toBe('DAY_DEBATE');
    expect(dawn.players.find((p) => p.id === 'd')!.alive).toBe(true);
  });

  it('refuses self-protection when defenderMayProtectSelf is false', () => {
    const s0 = defenderNight({ defenderMayProtectSelf: false });
    const refused = applyGmAction(s0, { type: 'DEFENDER_PROTECT', playerId: 'd' });
    expect(refused.error).toBeTruthy();
    expect(refused.nextState).toBe(s0);

    const protectedOther = applyGmAction(s0, { type: 'DEFENDER_PROTECT', playerId: 'v1' });
    expect(protectedOther.error).toBeUndefined();
    expect(protectedOther.nextState.pendingNight.defenderProtectedId).toBe('v1');
  });
});

describe('defenderMayRepeat', () => {
  const night2AfterProtectingV1 = (tableRules: RoomState['tableRules'] = {}) => {
    const s0 = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('d', 'defender'),
        seat('v1', 'villager', { name: 'Vivi' }),
        seat('v2', 'villager'),
      ],
      { phase: 'NIGHT', round: 1, nightQueue: ['defender', 'werewolf'], nightStepIndex: 0, tableRules }
    );
    return run(
      s0,
      { type: 'DEFENDER_PROTECT', playerId: 'v1' },
      { type: 'NEXT_NIGHT_STEP' },
      { type: 'WOLF_TARGET', playerId: 'v1' },
      { type: 'NEXT_NIGHT_STEP' },
      { type: 'SKIP_VOTE_TO_NIGHT' }
    );
  };

  it('refuses protecting the same player two nights running by default', () => {
    const night2 = night2AfterProtectingV1();
    expect(night2.round).toBe(2);
    expect(night2.lastProtectedId).toBe('v1');

    const refused = applyGmAction(night2, { type: 'DEFENDER_PROTECT', playerId: 'v1' });
    expect(refused.error).toMatch(/last night/);
    expect(refused.nextState).toBe(night2);

    const other = applyGmAction(night2, { type: 'DEFENDER_PROTECT', playerId: 'v2' });
    expect(other.error).toBeUndefined();
  });

  it('allows repeating the same target when defenderMayRepeat is true', () => {
    const night2 = night2AfterProtectingV1({ defenderMayRepeat: true });
    expect(night2.round).toBe(2);
    expect(night2.lastProtectedId).toBe('v1');

    const dawn2 = run(
      night2,
      { type: 'DEFENDER_PROTECT', playerId: 'v1' },
      { type: 'NEXT_NIGHT_STEP' },
      { type: 'WOLF_TARGET', playerId: 'v1' },
      { type: 'NEXT_NIGHT_STEP' }
    );
    expect(dawn2.phase).toBe('DAY_DEBATE');
    expect(dawn2.players.find((p) => p.id === 'v1')!.alive).toBe(true);
  });
});

describe('littleGirlPeeksFromNight2', () => {
  const night1 = (tableRules: RoomState['tableRules'] = {}) =>
    makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('lg', 'little_girl', { name: 'Linh' }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      { phase: 'NIGHT', round: 1, nightQueue: ['werewolf'], nightStepIndex: 0, tableRules }
    );

  it('allows catching the Little Girl on Night 1 by default', () => {
    const dawn = run(night1(), { type: 'TOGGLE_LITTLE_GIRL_CAUGHT' }, { type: 'NEXT_NIGHT_STEP' });
    expect(dawn.phase).toBe('DAY_DEBATE');
    expect(dawn.players.find((p) => p.id === 'lg')!.alive).toBe(false);
  });

  it('refuses catching the Little Girl on Night 1 when littleGirlPeeksFromNight2 is true, and allows it from Night 2', () => {
    const s0 = night1({ littleGirlPeeksFromNight2: true });
    const refused = applyGmAction(s0, { type: 'TOGGLE_LITTLE_GIRL_CAUGHT' });
    expect(refused.error).toBeTruthy();
    expect(refused.nextState).toBe(s0);

    // Finish Night 1 and Day 1 to reach Night 2, where catching her is allowed.
    const night2 = run(
      s0,
      { type: 'WOLF_TARGET', playerId: 'v1' },
      { type: 'NEXT_NIGHT_STEP' },
      { type: 'SKIP_VOTE_TO_NIGHT' }
    );
    expect(night2.round).toBe(2);

    const dawn2 = run(night2, { type: 'TOGGLE_LITTLE_GIRL_CAUGHT' }, { type: 'NEXT_NIGHT_STEP' });
    expect(dawn2.players.find((p) => p.id === 'lg')!.alive).toBe(false);
  });
});
