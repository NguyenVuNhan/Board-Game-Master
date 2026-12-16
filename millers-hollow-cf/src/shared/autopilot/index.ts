import { applyGmAction, hasOwnPower, roomMode, wolvesHaveParity } from '../engine';
import { isWolf } from '../roles';
import { tableRule } from '../tableRules';
import type { GmAction, PlayerAction, RoomState } from '../types';
import {
  closeVote,
  eligibleVoterIds,
  openVote,
  startDebateTimer,
  voteCandidates,
} from './day';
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
export { applyHostTable, closeVote, eligibleVoterIds, openVote, voteCandidates } from './day';

const RESOLVE_ACTIONS: GmAction['type'][] = [
  'RESOLVE_CHAIN',
  'HUNTER_HOLD_FIRE',
  'CAPTAIN_DESTROY_BADGE',
  'SCAPEGOAT_SET_VOTERS',
];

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

  if (action.type === 'BALLOT') {
    const vote = state.auto?.vote;
    if (state.phase !== 'DAY_DEBATE' || !vote || action.seq !== state.auto?.seq) {
      return { nextState: state, error: 'This vote is closed.' };
    }
    const eligible = eligibleVoterIds(state, vote);
    if (!eligible.includes(playerId)) {
      return { nextState: state, error: 'You cannot vote this time.' };
    }
    const candidates = voteCandidates(state, vote);
    if (!candidates.includes(action.targetId) || (vote.kind === 'lynch' && action.targetId === playerId)) {
      return { nextState: state, error: 'Pick one of the candidates.' };
    }
    const next = structuredClone(state);
    next.auto!.vote!.ballots[playerId] = action.targetId;
    if (eligible.every((id) => next.auto!.vote!.ballots[id] !== undefined)) {
      return { nextState: closeVote(next, now, rng) };
    }
    return { nextState: next };
  }

  if (action.type === 'RESOLVE') {
    if (
      state.phase !== 'DAWN_RESOLVE' ||
      !RESOLVE_ACTIONS.includes(action.action.type) ||
      state.pendingResolutions[0]?.playerId !== playerId
    ) {
      return { nextState: state, error: 'Not your choice to make.' };
    }
    const res = applyGmAction(state, action.action);
    if (res.error) {
      return { nextState: state, error: res.error };
    }
    return { nextState: res.nextState };
  }

  if (action.type === 'JUDGE_SIGNAL') {
    const player = state.players.find((p) => p.id === playerId);
    if (
      !player ||
      player.isHost ||
      !player.alive ||
      player.role !== 'stuttering_judge' ||
      state.powersLost ||
      !hasOwnPower(state, player)
    ) {
      return { nextState: state };
    }
    const res = applyGmAction(state, { type: 'JUDGE_SIGNAL' });
    if (res.error) {
      return { nextState: state, error: res.error };
    }
    return { nextState: res.nextState };
  }

  if (action.type === 'SELF_DESTRUCT') {
    const player = state.players.find((p) => p.id === playerId);
    if (
      !player ||
      player.isHost ||
      !player.alive ||
      !isWolf(player) ||
      !tableRule(state, 'wolfSelfDestruct')
    ) {
      return { nextState: state };
    }
    const res = applyGmAction(state, { type: 'WOLF_SELF_DESTRUCT', playerId });
    if (res.error) {
      return { nextState: state, error: res.error };
    }
    return { nextState: res.nextState };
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
      (prev.phase !== 'NIGHT' && out.auto.stepStartedAt === null) ||
      (prev.phase === 'NIGHT' && (prev.nightStepIndex !== out.nightStepIndex || prev.round !== out.round))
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

  if (out.phase === 'DAY_DEBATE' && prev.phase !== 'DAY_DEBATE') {
    if (wolvesHaveParity(out)) {
      return applyGmAction(out, { type: 'DECLARE_WOLF_WIN' }).nextState;
    }
    if (!out.captainSettled) {
      if (!out.auto.vote) openVote(out, 'captain');
    } else if (!out.auto.vote && !out.timer.running) {
      startDebateTimer(out, now);
    }
  }

  return out;
}

export function autoTick(
  state: RoomState,
  now: number,
  rng: () => number = Math.random
): RoomState {
  if (roomMode(state) !== 'NO_GM') return state;

  if (state.phase === 'DAY_DEBATE') {
    if (
      !state.auto?.vote &&
      state.timer.running &&
      state.timer.endsAtMs !== null &&
      state.timer.endsAtMs <= now
    ) {
      const next = structuredClone(state);
      openVote(next, next.captainSettled ? 'lynch' : 'captain');
      return next;
    }
    return state;
  }

  if (state.phase !== 'NIGHT') return state;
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
  const nightWake = state.phase === 'NIGHT' ? (state.auto?.wakeAt ?? null) : null;
  const timerWake = state.timer.running ? state.timer.endsAtMs : null;
  if (nightWake !== null && timerWake !== null) return Math.min(nightWake, timerWake);
  return nightWake ?? timerWake;
}
