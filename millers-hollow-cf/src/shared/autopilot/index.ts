import { applyGmAction, roomMode } from '../engine';
import type { PlayerAction, RoomState } from '../types';
import {
  emptyAutoState,
  forceStepEnd,
  keepThiefStep,
  startStep,
  STEP_ACTIONS,
  thiefMustSwap,
} from './night';
import { applyPackPick } from './pack';
import { AUTO_TIMINGS, randomIn } from './timing';

export { AUTO_TIMINGS, randomIn } from './timing';
export { calledPlayerIds, emptyAutoState, forceStepEnd, startStep, STEP_ACTIONS } from './night';

export function applyPlayerAction(
  state: RoomState,
  playerId: string,
  action: PlayerAction,
  now: number,
  rng: () => number = Math.random
): { nextState: RoomState; error?: string } {
  if (roomMode(state) !== 'NO_GM') {
    return { nextState: state, error: 'Not in No Game Master mode.' };
  }

  if (action.type !== 'NIGHT_DONE' && action.type !== 'NIGHT_ACT' && action.type !== 'PACK_PICK') {
    return { nextState: state, error: 'Not supported yet.' };
  }

  if (state.phase !== 'NIGHT') {
    return { nextState: state, error: 'Not in Night phase.' };
  }

  if (!state.auto || action.seq !== state.auto.seq) {
    return { nextState: state };
  }

  const called = state.auto.called;
  const step = state.nightQueue[state.nightStepIndex];

  if (action.type === 'NIGHT_DONE') {
    if (!called.includes(playerId)) {
      return { nextState: state };
    }
    if (step === 'cupid' && state.pendingNight.cupidPicked.length < 2) {
      return { nextState: state, error: 'Choose two Lovers.' };
    }
    if (step === 'thief' && thiefMustSwap(state)) {
      return { nextState: state, error: 'The Thief must take a Werewolf card.' };
    }
    const next = structuredClone(state);
    const auto = next.auto!;
    if (!auto.done.includes(playerId)) {
      auto.done.push(playerId);
    }
    if (called.every((id) => auto.done.includes(id))) {
      auto.wakeAt = now + randomIn(AUTO_TIMINGS.lockGraceMs, rng);
    }
    return { nextState: next };
  }

  if (action.type === 'PACK_PICK') {
    return applyPackPick(
      state,
      playerId,
      { targetId: action.targetId, caught: action.caught, infect: action.infect },
      now,
      rng
    );
  }

  // action.type === 'NIGHT_ACT'
  if (!called.includes(playerId)) {
    return { nextState: state, error: 'Not your turn.' };
  }
  const allowed = step ? STEP_ACTIONS[step] : undefined;
  if (!allowed || !allowed.includes(action.action.type)) {
    return { nextState: state, error: 'Action not allowed on this step.' };
  }
  const res = applyGmAction(state, action.action);
  if (res.error) {
    return { nextState: state, error: res.error };
  }
  return { nextState: keepThiefStep(state, res.nextState) };
}

export function autoAfterChange(
  prev: RoomState,
  next: RoomState,
  now: number,
  rng: () => number = Math.random
): RoomState {
  if (roomMode(next) !== 'NO_GM') return next;
  const out = structuredClone(next);
  if (!out.auto) out.auto = emptyAutoState();

  if (out.phase === 'NIGHT') {
    if (
      prev.phase !== 'NIGHT' ||
      prev.nightStepIndex !== out.nightStepIndex ||
      prev.round !== out.round
    ) {
      startStep(out, now, rng);
    }
  } else if (prev.phase === 'NIGHT') {
    out.auto.stepStartedAt = null;
    out.auto.wakeAt = null;
    out.auto.deadlineAt = null;
    out.auto.done = [];
    out.auto.packPicks = {};
  }

  return out;
}

export function autoTick(
  state: RoomState,
  now: number,
  rng: () => number = Math.random
): RoomState {
  if (roomMode(state) !== 'NO_GM' || state.phase !== 'NIGHT') return state;
  const auto = state.auto;
  if (!auto || auto.wakeAt === null || auto.wakeAt > now) return state;

  let current = state;
  if (auto.deadlineAt !== null && now >= auto.deadlineAt) {
    current = forceStepEnd(current);
  }

  const res = applyGmAction(current, { type: 'NEXT_NIGHT_STEP' });
  if (res.error) {
    const pushed = structuredClone(current);
    if (pushed.auto) pushed.auto.wakeAt = now + 1000;
    return pushed;
  }

  return autoAfterChange(state, res.nextState, now, rng);
}

export function nextWakeAt(state: RoomState): number | null {
  return state.auto?.wakeAt ?? null;
}
