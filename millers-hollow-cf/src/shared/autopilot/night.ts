import { applyGmAction, hasOwnPower } from '../engine';
import { isWolf, WOLF_ROLES } from '../roles';
import { tableRule } from '../tableRules';
import type { AutoState, GmAction, NightStep, RoomState } from '../types';
import { AUTO_TIMINGS, randomIn } from './timing';

export function emptyAutoState(): AutoState {
  return {
    seq: 0,
    stepStartedAt: null,
    wakeAt: null,
    deadlineAt: null,
    called: [],
    done: [],
    packPicks: {},
    vote: null,
    lastVote: null,
  };
}

/** Living non-host players who open their eyes on the current night step. */
export function calledPlayerIds(state: RoomState): string[] {
  if (state.phase !== 'NIGHT') return [];
  const step: NightStep | null = state.nightQueue[state.nightStepIndex] ?? null;
  if (!step) return [];
  return state.players
    .filter(
      (p) =>
        !p.isHost &&
        p.alive &&
        (step === 'lovers'
          ? p.loverId !== null
          : step === 'charmed'
            ? Boolean(p.charmed)
            : step === 'werewolf'
              ? isWolf(p)
              : p.role === step && hasOwnPower(state, p))
    )
    .map((p) => p.id);
}

/** Mutates the given cloned state to begin the current night step. */
export function startStep(state: RoomState, now: number, rng: () => number = Math.random): void {
  const auto = state.auto ?? (state.auto = emptyAutoState());
  auto.seq += 1;
  auto.stepStartedAt = now;
  auto.deadlineAt = now + AUTO_TIMINGS.stepMaxMs;
  auto.called = calledPlayerIds(state);
  auto.done = [];
  auto.packPicks = {};
  auto.wakeAt =
    auto.called.length === 0
      ? now + randomIn(AUTO_TIMINGS.bluffMs, rng)
      : auto.deadlineAt;
}

/** Allowed NIGHT_ACT engine actions per night step. */
export const STEP_ACTIONS: Partial<Record<NightStep, GmAction['type'][]>> = {
  seer: ['SEER_INSPECT'],
  witch: ['WITCH_TOGGLE_HEAL', 'WITCH_SET_POISON'],
  cupid: ['CUPID_TOGGLE'],
  defender: ['DEFENDER_PROTECT'],
  thief: ['THIEF_SWAP'],
  wolf_hound: ['WOLF_HOUND_CHOOSE'],
  wild_child: ['WILD_CHILD_MODEL'],
  big_bad_wolf: ['BIG_BAD_TARGET'],
  white_werewolf: ['WHITE_WOLF_TARGET'],
  raven: ['RAVEN_MARK'],
  piper: ['PIPER_TOGGLE'],
  hunter: ['HUNTER_AIM'],
};

/** The engine refuses to leave the Thief's step until the Thief takes a wolf card. */
export function thiefMustSwap(state: RoomState): boolean {
  if (state.spareCards.length === 2 && state.spareCards.every((c) => c === 'werewolf')) {
    return true;
  }
  const thiefAlive = state.players.some(
    (p) => !p.isHost && p.alive && p.role === 'thief' && hasOwnPower(state, p)
  );
  if (!thiefAlive) return false;
  const wolfAlive = state.players.some((p) => !p.isHost && p.alive && isWolf(p));
  if (!wolfAlive && state.spareCards.includes('werewolf')) {
    return true;
  }
  if (tableRule(state, 'thiefMustTakeAnyWolf') && state.spareCards.some((c) => WOLF_ROLES.includes(c))) {
    return true;
  }
  return false;
}

/** Runs at the stall limit so NEXT_NIGHT_STEP can advance cleanly. */
export function forceStepEnd(state: RoomState): RoomState {
  if (state.phase !== 'NIGHT') return state;
  const step = state.nightQueue[state.nightStepIndex];
  if (step === 'thief' && thiefMustSwap(state)) {
    const wolfSpareIdx = state.spareCards.findIndex((c) => WOLF_ROLES.includes(c));
    if (wolfSpareIdx >= 0) {
      return keepThiefStep(state, applyGmAction(state, { type: 'THIEF_SWAP', spareIndex: wolfSpareIdx }).nextState);
    }
  }
  if (step === 'werewolf' && state.pendingNight.wolfTargetId !== null) {
    const called = state.auto?.called ?? calledPlayerIds(state);
    const done = state.auto?.done ?? [];
    if (!called.every((id) => done.includes(id))) {
      return applyGmAction(state, { type: 'WOLF_TARGET', playerId: null }).nextState;
    }
  }
  return state;
}

/**
 * THIEF_SWAP rebuilds the night queue from the cards in hand, which drops the Thief's own step
 * and would slide the next role under the current index. Put the step back so it ends normally.
 */
export function keepThiefStep(before: RoomState, after: RoomState): RoomState {
  const idx = before.nightStepIndex;
  if (before.nightQueue[idx] !== 'thief' || after.nightQueue[idx] === 'thief') return after;
  const out = structuredClone(after);
  out.nightQueue.splice(idx, 0, 'thief');
  return out;
}
