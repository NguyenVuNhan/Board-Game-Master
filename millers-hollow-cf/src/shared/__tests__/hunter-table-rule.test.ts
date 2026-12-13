import { describe, expect, it } from 'vitest';
import { applyGmAction, createInitialRoomState } from '../engine';
import { projectStateFor } from '../projection';
import type { GmAction, Player, RoleId, RoomState } from '../types';

function seat(id: string, role: RoleId, extra: Partial<Player> = {}): Player {
  return { id, name: id, role, alive: true, isCaptain: false, loverId: null, connected: true, isHost: false, ...extra };
}

function makeRoom(players: Player[], extra: Partial<RoomState> = {}): RoomState {
  const s = createInitialRoomState('MH-HTR');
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

describe('table rules', () => {
  it('initialises to empty defaults and projects to everyone', () => {
    const s0 = makeRoom([seat('w1', 'werewolf'), seat('v1', 'villager')]);
    expect(s0.tableRules).toEqual({});

    const s1 = run(s0, { type: 'SET_TABLE_RULES', tableRules: { hunterMayHoldFire: true } });
    expect(s1.tableRules).toEqual({ hunterMayHoldFire: true });
    expect(projectStateFor(s1, 'gm').tableRules).toEqual({ hunterMayHoldFire: true });
    expect(projectStateFor(s1, 'v1').tableRules).toEqual({ hunterMayHoldFire: true });

    // Older saved rooms without tableRules default to strict rules ({}).
    const legacy = makeRoom([seat('v1', 'villager')]);
    delete legacy.tableRules;
    expect(projectStateFor(legacy, 'v1').tableRules).toEqual({});
  });

  it('only allows SET_TABLE_RULES in LOBBY and preserves them on RESET_TO_LOBBY', () => {
    const s0 = makeRoom([seat('w1', 'werewolf'), seat('v1', 'villager')]);
    const configured = run(s0, { type: 'SET_TABLE_RULES', tableRules: { hunterMayHoldFire: true } });

    const midGame: RoomState = { ...configured, phase: 'DAY_DEBATE', round: 1 };
    const refused = applyGmAction(midGame, { type: 'SET_TABLE_RULES', tableRules: { hunterMayHoldFire: false } });
    expect(refused.error).toBeTruthy();
    expect(refused.nextState).toBe(midGame);

    const reset = run(midGame, { type: 'RESET_TO_LOBBY' });
    expect(reset.phase).toBe('LOBBY');
    expect(reset.tableRules).toEqual({ hunterMayHoldFire: true });
  });
});

describe('HUNTER_HOLD_FIRE', () => {
  it('refuses to hold fire when the rule is off or nothing is pending', () => {
    const night = makeRoom(
      [seat('w1', 'werewolf'), seat('h', 'hunter', { name: 'Hana' }), seat('v1', 'villager'), seat('v2', 'villager')],
      { phase: 'NIGHT', round: 1, nightQueue: ['werewolf'], nightStepIndex: 0 }
    );
    const dawn = run(night, { type: 'WOLF_TARGET', playerId: 'h' }, { type: 'NEXT_NIGHT_STEP' });
    expect(dawn.phase).toBe('DAWN_RESOLVE');

    const ruleOff = applyGmAction(dawn, { type: 'HUNTER_HOLD_FIRE' });
    expect(ruleOff.error).toBeTruthy();
    expect(ruleOff.nextState).toBe(dawn);

    const day = makeRoom(
      [seat('w1', 'werewolf'), seat('h', 'hunter'), seat('v1', 'villager', { isCaptain: true }), seat('v2', 'villager')],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { hunterMayHoldFire: true } }
    );
    const nothingPending = applyGmAction(day, { type: 'HUNTER_HOLD_FIRE' });
    expect(nothingPending.error).toBeTruthy();
    expect(nothingPending.nextState).toBe(day);

    const captainPending = run(day, { type: 'LYNCH_PLAYER', playerId: 'v1' });
    expect(captainPending.pendingResolutions[0]?.type).toBe('CAPTAIN_SUCCESSION');
    const wrongResolution = applyGmAction(captainPending, { type: 'HUNTER_HOLD_FIRE' });
    expect(wrongResolution.error).toBeTruthy();
    expect(wrongResolution.nextState).toBe(captainPending);
  });

  it('goes to DAY_DEBATE when holding fire after a night death', () => {
    const s0 = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('h', 'hunter', { name: 'Hana' }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
        seat('v3', 'villager'),
      ],
      {
        phase: 'NIGHT',
        round: 1,
        nightQueue: ['werewolf'],
        nightStepIndex: 0,
        tableRules: { hunterMayHoldFire: true },
      }
    );

    const dawn = run(s0, { type: 'WOLF_TARGET', playerId: 'h' }, { type: 'NEXT_NIGHT_STEP' });
    expect(dawn.phase).toBe('DAWN_RESOLVE');
    expect(dawn.chainOrigin).toBe('NIGHT');

    const after = run(dawn, { type: 'HUNTER_HOLD_FIRE' });
    expect(after.phase).toBe('DAY_DEBATE');
    expect(after.round).toBe(1);
    expect(after.pendingResolutions).toEqual([]);
    expect(after.chainOrigin).toBeUndefined();
    expect(after.chronicle.at(-1)?.text).toBe('Hana the Hunter held their fire.');
    expect(after.chronicle.at(-1)?.msg).toBeDefined();
    expect(after.players.find((p) => p.id === 'v1')!.alive).toBe(true);
  });

  it('goes to NIGHT when holding fire after a day lynch', () => {
    const s0 = makeRoom(
      [seat('w1', 'werewolf'), seat('h', 'hunter', { name: 'Hana' }), seat('v1', 'villager'), seat('v2', 'villager')],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { hunterMayHoldFire: true } }
    );

    const dawn = run(s0, { type: 'LYNCH_PLAYER', playerId: 'h' });
    expect(dawn.phase).toBe('DAWN_RESOLVE');
    expect(dawn.chainOrigin).toBe('DAY');

    const after = run(dawn, { type: 'HUNTER_HOLD_FIRE' });
    expect(after.phase).toBe('NIGHT');
    expect(after.round).toBe(2);
    expect(after.pendingResolutions).toEqual([]);
    expect(after.chainOrigin).toBeUndefined();
    expect(after.chronicle.at(-1)?.text).toBe('Hana the Hunter held their fire.');
    expect(after.chronicle.at(-1)?.phase).toBe('DAY');
  });

  it('leaves Captain succession pending when a Hunter who is Captain holds fire', () => {
    const s0 = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('h', 'hunter', { name: 'Hana', isCaptain: true }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { hunterMayHoldFire: true } }
    );

    const dawn = run(s0, { type: 'LYNCH_PLAYER', playerId: 'h' });
    expect(dawn.pendingResolutions.map((r) => r.type)).toEqual(['HUNTER_SHOT', 'CAPTAIN_SUCCESSION']);

    const afterHold = run(dawn, { type: 'HUNTER_HOLD_FIRE' });
    expect(afterHold.phase).toBe('DAWN_RESOLVE');
    expect(afterHold.chainOrigin).toBe('DAY');
    expect(afterHold.pendingResolutions).toEqual([{ type: 'CAPTAIN_SUCCESSION', playerId: 'h' }]);

    const afterSuccession = run(afterHold, { type: 'RESOLVE_CHAIN', targetId: 'v1' });
    expect(afterSuccession.phase).toBe('NIGHT');
    expect(afterSuccession.round).toBe(2);
    expect(afterSuccession.players.find((p) => p.id === 'v1')!.isCaptain).toBe(true);
    expect(afterSuccession.chainOrigin).toBeUndefined();
  });

  it('sets the winner when holding fire leaves a decided game', () => {
    const s0 = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('h', 'hunter', { name: 'Hana' }),
        seat('v1', 'villager', { alive: false }),
      ],
      {
        phase: 'NIGHT',
        round: 2,
        nightQueue: ['werewolf'],
        nightStepIndex: 0,
        tableRules: { hunterMayHoldFire: true },
      }
    );

    const dawn = run(s0, { type: 'WOLF_TARGET', playerId: 'h' }, { type: 'NEXT_NIGHT_STEP' });
    expect(dawn.phase).toBe('DAWN_RESOLVE');
    expect(dawn.winner).toBeNull();

    const after = run(dawn, { type: 'HUNTER_HOLD_FIRE' });
    expect(after.phase).toBe('GAME_OVER');
    expect(after.winner?.team).toBe('WEREWOLF');
    expect(after.chainOrigin).toBeUndefined();
  });
});

describe('Hunter final shot projection', () => {
  it('gives myFinalShot only to the dying Hunter whose shot is first in the queue', () => {
    const s0 = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('h', 'hunter', { name: 'Hana', isCaptain: true }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { hunterMayHoldFire: true } }
    );

    const dawn = run(s0, { type: 'LYNCH_PLAYER', playerId: 'h' });
    const hunterView = projectStateFor(dawn, 'h');
    const villagerView = projectStateFor(dawn, 'v1');
    const wolfView = projectStateFor(dawn, 'w1');

    expect(hunterView.playerView?.myFinalShot).toBe(true);
    expect(villagerView.playerView?.myFinalShot).toBe(false);
    expect(wolfView.playerView?.myFinalShot).toBe(false);
    expect(JSON.stringify(hunterView)).not.toContain('pendingResolutions');
    expect(JSON.stringify(villagerView)).not.toContain('pendingResolutions');

    // Once the shot is resolved and only Captain succession remains, myFinalShot turns off.
    const captainStep = run(dawn, { type: 'HUNTER_HOLD_FIRE' });
    expect(projectStateFor(captainStep, 'h').playerView?.myFinalShot).toBe(false);
  });
});

describe('Angel round-1 win skips DAWN_RESOLVE', () => {
  it('goes straight to GAME_OVER when a Captain Angel is lynched in round 1', () => {
    const s0 = makeRoom(
      [seat('w1', 'werewolf'), seat('a', 'angel', { isCaptain: true }), seat('v1', 'villager'), seat('v2', 'villager')],
      { phase: 'DAY_DEBATE', round: 1 }
    );

    const s = run(s0, { type: 'LYNCH_PLAYER', playerId: 'a' });
    expect(s.phase).toBe('GAME_OVER');
    expect(s.winner?.team).toBe('ANGEL');
    expect(s.pendingResolutions).toEqual([]);
    expect(s.chainOrigin).toBeUndefined();
  });

  it('goes straight to GAME_OVER when the Angel dies on Night 1 with a Hunter in the same chain', () => {
    const s0 = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('a', 'angel', { loverId: 'h' }),
        seat('h', 'hunter', { loverId: 'a' }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      { phase: 'NIGHT', round: 1, nightQueue: ['werewolf'], nightStepIndex: 0 }
    );

    const s = run(s0, { type: 'WOLF_TARGET', playerId: 'a' }, { type: 'NEXT_NIGHT_STEP' });
    expect(s.phase).toBe('GAME_OVER');
    expect(s.winner?.team).toBe('ANGEL');
    expect(s.pendingResolutions).toEqual([]);
    expect(s.chainOrigin).toBeUndefined();
  });

  it('goes straight to GAME_OVER when a Hunter shoots a Captain Angel in round 1', () => {
    const s0 = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('h', 'hunter'),
        seat('a', 'angel', { isCaptain: true }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      { phase: 'NIGHT', round: 1, nightQueue: ['werewolf'], nightStepIndex: 0 }
    );

    const dawn = run(s0, { type: 'WOLF_TARGET', playerId: 'h' }, { type: 'NEXT_NIGHT_STEP' });
    expect(dawn.phase).toBe('DAWN_RESOLVE');

    const s = run(dawn, { type: 'RESOLVE_CHAIN', targetId: 'a' });
    expect(s.phase).toBe('GAME_OVER');
    expect(s.winner?.team).toBe('ANGEL');
    expect(s.pendingResolutions).toEqual([]);
    expect(s.chainOrigin).toBeUndefined();
  });
});
