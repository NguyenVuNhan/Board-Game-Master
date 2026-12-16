import { applyGmAction, hasOwnPower } from '../engine';
import { tableRule } from '../tableRules';
import type { RoomState } from '../types';
import { AUTO_TIMINGS, randomIn } from './timing';

export function applyPackPick(
  state: RoomState,
  wolfId: string,
  pick: { targetId: string | null; caught: boolean; infect?: boolean },
  now: number,
  rng: () => number = Math.random
): { nextState: RoomState; error?: string } {
  const step = state.nightQueue[state.nightStepIndex];
  const called = state.auto?.called ?? [];
  if (step !== 'werewolf' || !called.includes(wolfId)) {
    return { nextState: state, error: 'Not your turn.' };
  }

  if (state.round === 1 && tableRule(state, 'noWolfKillNight1')) {
    return { nextState: state, error: 'No wolf kill on Night 1: the pack only meets tonight.' };
  }

  // Once the pack agreed, the choice stands for the night.
  if (called.every((id) => state.auto?.done.includes(id))) {
    return { nextState: state, error: 'The pack has already chosen.' };
  }

  const next = structuredClone(state);
  const auto = next.auto!;
  auto.packPicks[wolfId] = pick;

  const picks = called.map((id) => auto.packPicks[id]);
  const first = picks[0];
  const consensus =
    first !== undefined &&
    first.targetId !== null &&
    picks.every(
      (p) => p !== undefined && p.targetId === first.targetId && p.caught === first.caught
    );

  if (!consensus) {
    return { nextState: next };
  }

  const targetId = first.targetId!;
  const lg = next.players.find(
    (p) => !p.isHost && p.alive && p.role === 'little_girl' && hasOwnPower(next, p)
  );
  const catchApplies =
    first.caught &&
    !(next.round === 1 && tableRule(next, 'littleGirlPeeksFromNight2')) &&
    lg !== undefined &&
    lg.id === targetId;

  const father = next.players.find(
    (p) => !p.isHost && p.alive && p.role === 'accursed_wolf_father'
  );
  const fatherWantsInfect =
    !catchApplies &&
    father !== undefined &&
    called.includes(father.id) &&
    auto.packPicks[father.id]?.infect === true &&
    !next.infectUsed;

  let working: RoomState = next;
  const wolfRes = applyGmAction(working, { type: 'WOLF_TARGET', playerId: targetId });
  if (wolfRes.error) {
    return { nextState: next, error: wolfRes.error };
  }
  working = wolfRes.nextState;

  if (catchApplies) {
    const catchRes = applyGmAction(working, { type: 'TOGGLE_LITTLE_GIRL_CAUGHT' });
    if (catchRes.error) {
      return { nextState: next, error: catchRes.error };
    }
    working = catchRes.nextState;
  } else if (fatherWantsInfect) {
    const infectRes = applyGmAction(working, { type: 'FATHER_TOGGLE_INFECT' });
    if (infectRes.error) {
      return { nextState: next, error: infectRes.error };
    }
    working = infectRes.nextState;
  }

  const outAuto = working.auto!;
  for (const id of called) {
    if (!outAuto.done.includes(id)) {
      outAuto.done.push(id);
    }
  }
  outAuto.wakeAt = now + randomIn(AUTO_TIMINGS.lockGraceMs, rng);

  return { nextState: working };
}
