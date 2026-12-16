import { describe, expect, it } from 'vitest';
import {
  applyPlayerAction,
  AUTO_TIMINGS,
  autoAfterChange,
  autoTick,
  nextWakeAt,
} from '../autopilot';
import { applyGmAction, createInitialRoomState } from '../engine';
import type { NightStep, Player, RoleId, RoomState } from '../types';

const rngZero = () => 0;

function makePlayer(id: string, role: RoleId, alive = true): Player {
  return {
    id,
    name: id.toUpperCase(),
    role,
    alive,
    isCaptain: false,
    loverId: null,
    connected: true,
    isHost: false,
  };
}

function makeNoGmNightState(opts: {
  players: Player[];
  nightQueue: NightStep[];
  nightStepIndex?: number;
  spareCards?: RoleId[];
  round?: number;
  tableRules?: RoomState['tableRules'];
}): RoomState {
  const base = createInitialRoomState('AUTO');
  base.hostId = opts.players[0]?.id ?? 'h';
  base.mode = 'NO_GM';
  base.phase = 'NIGHT';
  base.round = opts.round ?? 1;
  base.players = opts.players;
  base.nightQueue = opts.nightQueue;
  base.nightStepIndex = opts.nightStepIndex ?? 0;
  base.spareCards = opts.spareCards ?? [];
  base.tableRules = opts.tableRules ?? {};

  const prev = structuredClone(base);
  prev.phase = 'DEAL';
  return autoAfterChange(prev, base, 1000, rngZero);
}

describe('Autopilot night', () => {
  it('starts night 1 at the first step with a bluff wait when its role is dead', () => {
    const now = 5000;
    const base = createInitialRoomState('BLUFF');
    base.hostId = 'h';
    base.mode = 'NO_GM';
    base.phase = 'NIGHT';
    base.round = 1;
    base.players = [
      makePlayer('h', 'seer', false),
      makePlayer('p1', 'werewolf', true),
      makePlayer('p2', 'villager', true),
      makePlayer('p3', 'villager', true),
    ];
    base.nightQueue = ['seer', 'werewolf'];
    base.nightStepIndex = 0;

    const prev = structuredClone(base);
    prev.phase = 'DEAL';
    const state = autoAfterChange(prev, base, now, rngZero);

    expect(state.auto?.seq).toBe(1);
    expect(state.auto?.wakeAt).toBe(now + AUTO_TIMINGS.bluffMs[0]);
    expect(state.auto?.wakeAt).toBe(now + 8000);
  });

  it('waits for the called player, then ends after the grace', () => {
    const start = 1000;
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('h', 'seer'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'villager'),
        makePlayer('p3', 'villager'),
      ],
      nightQueue: ['seer', 'werewolf'],
    });
    expect(state0.auto?.wakeAt).toBe(start + AUTO_TIMINGS.stepMaxMs);

    const actRes = applyPlayerAction(
      state0,
      'h',
      { type: 'NIGHT_ACT', seq: state0.auto!.seq, action: { type: 'SEER_INSPECT', playerId: 'p1' } },
      start + 500,
      rngZero
    );
    expect(actRes.error).toBeUndefined();
    expect(actRes.nextState.pendingNight.seerCheckedId).toBe('p1');
    expect(actRes.nextState.auto?.done).toEqual([]);

    const doneNow = start + 1000;
    const doneRes = applyPlayerAction(
      actRes.nextState,
      'h',
      { type: 'NIGHT_DONE', seq: actRes.nextState.auto!.seq },
      doneNow,
      rngZero
    );
    expect(doneRes.error).toBeUndefined();
    expect(doneRes.nextState.auto?.done).toEqual(['h']);
    expect(doneRes.nextState.auto?.wakeAt).toBe(doneNow + 2000);

    // Before grace expires, tick is a no-op
    const beforeGrace = autoTick(doneRes.nextState, doneNow + 1999, rngZero);
    expect(beforeGrace).toBe(doneRes.nextState);

    const afterGrace = autoTick(doneRes.nextState, doneNow + 2000, rngZero);
    expect(afterGrace.nightStepIndex).toBe(1);
    expect(afterGrace.auto?.seq).toBe(state0.auto!.seq + 1);
  });

  it('treats a NIGHT_DONE from a player who is not called as a decoy', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('h', 'seer'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'villager'),
      ],
      nightQueue: ['seer', 'werewolf'],
    });

    const snapshot = structuredClone(state0);
    const res = applyPlayerAction(
      state0,
      'p2',
      { type: 'NIGHT_DONE', seq: state0.auto!.seq },
      2000,
      rngZero
    );
    expect(res.error).toBeUndefined();
    expect(res.nextState).toEqual(snapshot);
  });

  it('refuses NIGHT_ACT from a player who is not called, or an action not in STEP_ACTIONS', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('h', 'seer'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'villager'),
      ],
      nightQueue: ['seer', 'werewolf'],
    });

    const notCalled = applyPlayerAction(
      state0,
      'p1',
      { type: 'NIGHT_ACT', seq: state0.auto!.seq, action: { type: 'SEER_INSPECT', playerId: 'p2' } },
      2000,
      rngZero
    );
    expect(notCalled.error).toBeTruthy();
    expect(notCalled.nextState).toBe(state0);

    const wrongAction = applyPlayerAction(
      state0,
      'h',
      { type: 'NIGHT_ACT', seq: state0.auto!.seq, action: { type: 'DEFENDER_PROTECT', playerId: 'p2' } },
      2000,
      rngZero
    );
    expect(wrongAction.error).toBeTruthy();
    expect(wrongAction.nextState).toBe(state0);
  });

  it('ignores actions carrying a stale seq', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('h', 'seer'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'villager'),
      ],
      nightQueue: ['seer', 'werewolf'],
    });

    const staleSeq = state0.auto!.seq - 1;
    const res1 = applyPlayerAction(
      state0,
      'h',
      { type: 'NIGHT_DONE', seq: staleSeq },
      2000,
      rngZero
    );
    expect(res1.error).toBeUndefined();
    expect(res1.nextState).toBe(state0);

    const res2 = applyPlayerAction(
      state0,
      'h',
      { type: 'NIGHT_ACT', seq: staleSeq, action: { type: 'SEER_INSPECT', playerId: 'p1' } },
      2000,
      rngZero
    );
    expect(res2.error).toBeUndefined();
    expect(res2.nextState).toBe(state0);
  });

  it('ends a step at the stall limit when nobody locks', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('h', 'seer'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'villager'),
        makePlayer('p3', 'villager'),
      ],
      nightQueue: ['seer', 'werewolf'],
    });

    const after = autoTick(state0, 1000 + AUTO_TIMINGS.stepMaxMs, rngZero);
    expect(after.nightStepIndex).toBe(1);
    expect(after.pendingNight.seerCheckedId).toBeNull();
    expect(after.auto?.seq).toBe(state0.auto!.seq + 1);
  });

  it('forces the Thief into a wolf card at the stall limit', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('h', 'thief'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'villager'),
        makePlayer('p3', 'villager'),
      ],
      nightQueue: ['thief', 'werewolf'],
      spareCards: ['werewolf', 'werewolf'],
    });

    const after = autoTick(state0, 1000 + AUTO_TIMINGS.stepMaxMs, rngZero);
    expect(after.players.find((p) => p.id === 'h')?.role).toBe('werewolf');
    expect(after.nightStepIndex).toBe(1);
  });

  it('keeps the Thief step after a swap, and the Thief can still lock it', () => {
    const state0 = makeNoGmNightState({
      players: [makePlayer('h', 'thief'), makePlayer('p1', 'werewolf'), makePlayer('p2', 'villager'), makePlayer('p3', 'seer')],
      nightQueue: ['thief', 'seer', 'werewolf'],
      spareCards: ['villager', 'witch'],
    });
    const seq = state0.auto!.seq;
    const swapped = applyPlayerAction(state0, 'h', { type: 'NIGHT_ACT', seq, action: { type: 'THIEF_SWAP', spareIndex: 1 } }, 2000, rngZero);
    expect(swapped.error).toBeUndefined();
    expect(swapped.nextState.players.find((p) => p.id === 'h')?.role).toBe('witch');
    expect(swapped.nextState.nightQueue[0]).toBe('thief');
    const locked = applyPlayerAction(swapped.nextState, 'h', { type: 'NIGHT_DONE', seq }, 3000, rngZero);
    expect(locked.nextState.auto!.wakeAt).toBe(3000 + AUTO_TIMINGS.lockGraceMs[0]);
    const after = autoTick(locked.nextState, 5000, rngZero);
    expect(after.nightQueue[after.nightStepIndex]).toBe('seer');
    expect(after.auto!.called).toEqual(['p3']);
  });

  it('refuses the Thief lock while a wolf card must be taken', () => {
    const state0 = makeNoGmNightState({
      players: [makePlayer('h', 'thief'), makePlayer('p1', 'werewolf'), makePlayer('p2', 'villager'), makePlayer('p3', 'villager')],
      nightQueue: ['thief', 'werewolf'],
      spareCards: ['werewolf', 'werewolf'],
    });
    const res = applyPlayerAction(state0, 'h', { type: 'NIGHT_DONE', seq: state0.auto!.seq }, 2000, rngZero);
    expect(res.error).toBe('The Thief must take a Werewolf card.');
  });

  it('refuses a Cupid lock with fewer than two picks', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('h', 'cupid'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'villager'),
        makePlayer('p3', 'villager'),
      ],
      nightQueue: ['cupid', 'lovers', 'werewolf'],
    });

    const noPick = applyPlayerAction(
      state0,
      'h',
      { type: 'NIGHT_DONE', seq: state0.auto!.seq },
      2000,
      rngZero
    );
    expect(noPick.error).toBe('Choose two Lovers.');
    expect(noPick.nextState).toBe(state0);

    const onePick = applyPlayerAction(
      state0,
      'h',
      { type: 'NIGHT_ACT', seq: state0.auto!.seq, action: { type: 'CUPID_TOGGLE', playerId: 'p1' } },
      2100,
      rngZero
    );
    expect(onePick.error).toBeUndefined();

    const stillOne = applyPlayerAction(
      onePick.nextState,
      'h',
      { type: 'NIGHT_DONE', seq: onePick.nextState.auto!.seq },
      2200,
      rngZero
    );
    expect(stillOne.error).toBe('Choose two Lovers.');

    const twoPicks = applyPlayerAction(
      onePick.nextState,
      'h',
      { type: 'NIGHT_ACT', seq: onePick.nextState.auto!.seq, action: { type: 'CUPID_TOGGLE', playerId: 'p2' } },
      2300,
      rngZero
    );
    expect(twoPicks.error).toBeUndefined();

    const locked = applyPlayerAction(
      twoPicks.nextState,
      'h',
      { type: 'NIGHT_DONE', seq: twoPicks.nextState.auto!.seq },
      2400,
      rngZero
    );
    expect(locked.error).toBeUndefined();
    expect(locked.nextState.auto?.wakeAt).toBe(2400 + 2000);
  });

  it('nextWakeAt returns the current wakeAt at night', () => {
    const lobby = createInitialRoomState('WAKE');
    lobby.hostId = 'h';
    lobby.deckConfig = {
      werewolf: 1,
      seer: true,
      witch: false,
      hunter: false,
      cupid: false,
      little_girl: false,
      defender: false,
      thief: false,
    };
    lobby.players = [
      { id: 'h', name: 'Host', role: 'villager', alive: false, isCaptain: false, loverId: null, connected: true, isHost: true },
      makePlayer('p1', 'villager'),
      makePlayer('p2', 'villager'),
      makePlayer('p3', 'villager'),
    ];
    const noGm = applyGmAction(lobby, { type: 'SET_MODE', mode: 'NO_GM' }).nextState;
    const dealt = applyGmAction(noGm, { type: 'START_GAME' }, rngZero).nextState;
    const night = applyGmAction(dealt, { type: 'BEGIN_NIGHT' }).nextState;
    const after = autoAfterChange(dealt, night, 3000, rngZero);

    expect(nextWakeAt(after)).toBe(after.auto?.wakeAt ?? null);
    expect(nextWakeAt(after)).toBe(3000 + AUTO_TIMINGS.stepMaxMs);
  });
});
