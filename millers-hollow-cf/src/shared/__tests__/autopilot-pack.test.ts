import { describe, expect, it } from 'vitest';
import {
  applyPlayerAction,
  AUTO_TIMINGS,
  autoAfterChange,
} from '../autopilot';
import { createInitialRoomState } from '../engine';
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

describe('Autopilot pack', () => {
  it('kills only once every wolf picks the same target', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('w1', 'werewolf'),
        makePlayer('w2', 'werewolf'),
        makePlayer('p3', 'villager'),
        makePlayer('p4', 'villager'),
      ],
      nightQueue: ['werewolf'],
    });
    const seq = state0.auto!.seq;

    const first = applyPlayerAction(
      state0,
      'w1',
      { type: 'PACK_PICK', seq, targetId: 'p3', caught: false },
      2000,
      rngZero
    );
    expect(first.error).toBeUndefined();
    expect(first.nextState.pendingNight.wolfTargetId).toBeNull();
    expect(first.nextState.auto?.done).toEqual([]);

    const second = applyPlayerAction(
      first.nextState,
      'w2',
      { type: 'PACK_PICK', seq, targetId: 'p3', caught: false },
      2500,
      rngZero
    );
    expect(second.error).toBeUndefined();
    expect(second.nextState.pendingNight.wolfTargetId).toBe('p3');
    expect(second.nextState.auto?.done).toEqual(['w1', 'w2']);
    expect(second.nextState.auto?.wakeAt).toBe(2500 + AUTO_TIMINGS.lockGraceMs[0]);
  });

  it('a wolf changing their pick to match reaches consensus', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('w1', 'werewolf'),
        makePlayer('w2', 'werewolf'),
        makePlayer('p3', 'villager'),
        makePlayer('p4', 'villager'),
      ],
      nightQueue: ['werewolf'],
    });
    const seq = state0.auto!.seq;

    const r1 = applyPlayerAction(
      state0,
      'w1',
      { type: 'PACK_PICK', seq, targetId: 'p3', caught: false },
      2000,
      rngZero
    );
    const r2 = applyPlayerAction(
      r1.nextState,
      'w2',
      { type: 'PACK_PICK', seq, targetId: 'p4', caught: false },
      2100,
      rngZero
    );
    expect(r2.nextState.pendingNight.wolfTargetId).toBeNull();
    expect(r2.nextState.auto?.done).toEqual([]);

    const r3 = applyPlayerAction(
      r2.nextState,
      'w1',
      { type: 'PACK_PICK', seq, targetId: 'p4', caught: false },
      2200,
      rngZero
    );
    expect(r3.error).toBeUndefined();
    expect(r3.nextState.pendingNight.wolfTargetId).toBe('p4');
    expect(r3.nextState.auto?.done).toEqual(['w1', 'w2']);
    expect(r3.nextState.auto?.wakeAt).toBe(2200 + AUTO_TIMINGS.lockGraceMs[0]);
  });

  it('different caught flags are not consensus', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('w1', 'werewolf'),
        makePlayer('w2', 'werewolf'),
        makePlayer('lg', 'little_girl'),
        makePlayer('p4', 'villager'),
      ],
      nightQueue: ['werewolf'],
    });
    const seq = state0.auto!.seq;

    const r1 = applyPlayerAction(
      state0,
      'w1',
      { type: 'PACK_PICK', seq, targetId: 'lg', caught: true },
      2000,
      rngZero
    );
    const r2 = applyPlayerAction(
      r1.nextState,
      'w2',
      { type: 'PACK_PICK', seq, targetId: 'lg', caught: false },
      2100,
      rngZero
    );
    expect(r2.error).toBeUndefined();
    expect(r2.nextState.pendingNight.wolfTargetId).toBeNull();
    expect(r2.nextState.pendingNight.littleGirlCaught).toBe(false);
    expect(r2.nextState.auto?.done).toEqual([]);
  });

  it('catching the real Little Girl applies the caught rules', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('w1', 'werewolf'),
        makePlayer('w2', 'werewolf'),
        makePlayer('lg', 'little_girl'),
        makePlayer('p4', 'villager'),
      ],
      nightQueue: ['werewolf'],
    });
    const seq = state0.auto!.seq;

    const r1 = applyPlayerAction(
      state0,
      'w1',
      { type: 'PACK_PICK', seq, targetId: 'lg', caught: true },
      2000,
      rngZero
    );
    const r2 = applyPlayerAction(
      r1.nextState,
      'w2',
      { type: 'PACK_PICK', seq, targetId: 'lg', caught: true },
      2100,
      rngZero
    );
    expect(r2.error).toBeUndefined();
    expect(r2.nextState.pendingNight.wolfTargetId).toBe('lg');
    expect(r2.nextState.pendingNight.littleGirlCaught).toBe(true);
    expect(r2.nextState.auto?.done).toEqual(['w1', 'w2']);
  });

  it('catching the wrong player is an ordinary kill with no error', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('w1', 'werewolf'),
        makePlayer('w2', 'werewolf'),
        makePlayer('lg', 'little_girl'),
        makePlayer('p4', 'villager'),
      ],
      nightQueue: ['werewolf'],
    });
    const seq = state0.auto!.seq;

    const r1 = applyPlayerAction(
      state0,
      'w1',
      { type: 'PACK_PICK', seq, targetId: 'p4', caught: true },
      2000,
      rngZero
    );
    const r2 = applyPlayerAction(
      r1.nextState,
      'w2',
      { type: 'PACK_PICK', seq, targetId: 'p4', caught: true },
      2100,
      rngZero
    );
    expect(r2.error).toBeUndefined();
    expect(r2.nextState.pendingNight.wolfTargetId).toBe('p4');
    expect(r2.nextState.pendingNight.littleGirlCaught).toBe(false);
    expect(r2.nextState.auto?.done).toEqual(['w1', 'w2']);
  });

  it('hides nothing when no Little Girl is dealt: the catch is an ordinary kill', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('w1', 'werewolf'),
        makePlayer('w2', 'werewolf'),
        makePlayer('p3', 'seer'),
        makePlayer('p4', 'villager'),
      ],
      nightQueue: ['werewolf'],
    });
    const seq = state0.auto!.seq;

    const r1 = applyPlayerAction(
      state0,
      'w1',
      { type: 'PACK_PICK', seq, targetId: 'p3', caught: true },
      2000,
      rngZero
    );
    const r2 = applyPlayerAction(
      r1.nextState,
      'w2',
      { type: 'PACK_PICK', seq, targetId: 'p3', caught: true },
      2100,
      rngZero
    );
    expect(r2.error).toBeUndefined();
    expect(r2.nextState.pendingNight.wolfTargetId).toBe('p3');
    expect(r2.nextState.pendingNight.littleGirlCaught).toBe(false);
    expect(r2.nextState.auto?.done).toEqual(['w1', 'w2']);
  });

  it('refuses a catch on night 1 under littleGirlPeeksFromNight2 as an ordinary kill', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('w1', 'werewolf'),
        makePlayer('w2', 'werewolf'),
        makePlayer('lg', 'little_girl'),
        makePlayer('p4', 'villager'),
      ],
      nightQueue: ['werewolf'],
      round: 1,
      tableRules: { littleGirlPeeksFromNight2: true },
    });
    const seq = state0.auto!.seq;

    const r1 = applyPlayerAction(
      state0,
      'w1',
      { type: 'PACK_PICK', seq, targetId: 'lg', caught: true },
      2000,
      rngZero
    );
    const r2 = applyPlayerAction(
      r1.nextState,
      'w2',
      { type: 'PACK_PICK', seq, targetId: 'lg', caught: true },
      2100,
      rngZero
    );
    expect(r2.error).toBeUndefined();
    expect(r2.nextState.pendingNight.wolfTargetId).toBe('lg');
    expect(r2.nextState.pendingNight.littleGirlCaught).toBe(false);
    expect(r2.nextState.auto?.done).toEqual(['w1', 'w2']);
  });

  it('the Wolf-Father infect flag infects the agreed victim', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('wf', 'accursed_wolf_father'),
        makePlayer('w2', 'werewolf'),
        makePlayer('p3', 'villager'),
        makePlayer('p4', 'villager'),
      ],
      nightQueue: ['werewolf'],
    });
    const seq = state0.auto!.seq;

    const r1 = applyPlayerAction(
      state0,
      'wf',
      { type: 'PACK_PICK', seq, targetId: 'p3', caught: false, infect: true },
      2000,
      rngZero
    );
    const r2 = applyPlayerAction(
      r1.nextState,
      'w2',
      { type: 'PACK_PICK', seq, targetId: 'p3', caught: false },
      2100,
      rngZero
    );
    expect(r2.error).toBeUndefined();
    expect(r2.nextState.pendingNight.wolfTargetId).toBe('p3');
    expect(r2.nextState.pendingNight.infect).toBe(true);
    expect(r2.nextState.auto?.done).toEqual(['wf', 'w2']);
  });

  it('refuses PACK_PICK from a non-wolf or outside the werewolf step', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('w1', 'werewolf'),
        makePlayer('s1', 'seer'),
        makePlayer('p3', 'villager'),
        makePlayer('p4', 'villager'),
      ],
      nightQueue: ['seer', 'werewolf'],
      nightStepIndex: 0,
    });

    const wrongStep = applyPlayerAction(
      state0,
      'w1',
      { type: 'PACK_PICK', seq: state0.auto!.seq, targetId: 'p3', caught: false },
      2000,
      rngZero
    );
    expect(wrongStep.error).toBe('Not your turn.');
    expect(wrongStep.nextState).toBe(state0);

    const wolfStepState = makeNoGmNightState({
      players: [
        makePlayer('w1', 'werewolf'),
        makePlayer('s1', 'seer'),
        makePlayer('p3', 'villager'),
        makePlayer('p4', 'villager'),
      ],
      nightQueue: ['seer', 'werewolf'],
      nightStepIndex: 1,
    });

    const nonWolf = applyPlayerAction(
      wolfStepState,
      's1',
      { type: 'PACK_PICK', seq: wolfStepState.auto!.seq, targetId: 'p3', caught: false },
      2000,
      rngZero
    );
    expect(nonWolf.error).toBe('Not your turn.');
    expect(nonWolf.nextState).toBe(wolfStepState);
  });

  it('refuses PACK_PICK on night 1 under noWolfKillNight1', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('w1', 'werewolf'),
        makePlayer('p2', 'villager'),
        makePlayer('p3', 'villager'),
      ],
      nightQueue: ['werewolf'],
      round: 1,
      tableRules: { noWolfKillNight1: true },
    });

    const res = applyPlayerAction(
      state0,
      'w1',
      { type: 'PACK_PICK', seq: state0.auto!.seq, targetId: 'p2', caught: false },
      2000,
      rngZero
    );
    expect(res.error).toBe('No wolf kill on Night 1: the pack only meets tonight.');
    expect(res.nextState).toBe(state0);
  });

  it('keeps picks open and returns error if consensus target is rejected by the engine', () => {
    const state0 = makeNoGmNightState({
      players: [
        makePlayer('w1', 'werewolf'),
        makePlayer('w2', 'werewolf'),
        makePlayer('p3', 'villager'),
      ],
      nightQueue: ['werewolf'],
    });
    const seq = state0.auto!.seq;

    const r1 = applyPlayerAction(
      state0,
      'w1',
      { type: 'PACK_PICK', seq, targetId: 'w2', caught: false },
      2000,
      rngZero
    );
    const r2 = applyPlayerAction(
      r1.nextState,
      'w2',
      { type: 'PACK_PICK', seq, targetId: 'w2', caught: false },
      2100,
      rngZero
    );
    expect(r2.error).toBe('The pack never hunts its own.');
    expect(r2.nextState.pendingNight.wolfTargetId).toBeNull();
    expect(r2.nextState.auto?.done).toEqual([]);
    expect(r2.nextState.auto?.packPicks).toEqual({
      w1: { targetId: 'w2', caught: false },
      w2: { targetId: 'w2', caught: false },
    });
  });
});
