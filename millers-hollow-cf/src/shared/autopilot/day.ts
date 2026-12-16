import { applyGmAction, hasOwnPower, roomMode, wolvesHaveParity } from '../engine';
import { tableRule } from '../tableRules';
import type { AutoVote, HostTableAction, Player, RoomState } from '../types';
import { activeScapegoatVoters, computeVoteState } from '../votes';
import { emptyAutoState, startStep } from './night';

function livingPlayers(state: RoomState): Player[] {
  return state.players.filter((p) => !p.isHost && p.alive);
}

/** Living non-host players allowed to cast a ballot in the given vote. */
export function eligibleVoterIds(state: RoomState, vote: AutoVote): string[] {
  const living = livingPlayers(state);
  if (vote.kind === 'captain') {
    return living.map((p) => p.id);
  }
  if (vote.kind === 'captainTieBreak') {
    const captain = living.find((p) => p.isCaptain);
    return captain ? [captain.id] : [];
  }
  const scapegoatVoters = activeScapegoatVoters(state);
  return living
    .filter((p) => !p.revealed && (!scapegoatVoters || scapegoatVoters.includes(p.id)))
    .map((p) => p.id);
}

/** Valid target ids for the given vote (excluding per-voter self-lynch restriction). */
export function voteCandidates(state: RoomState, vote: AutoVote): string[] {
  const livingIds = livingPlayers(state).map((p) => p.id);
  if (vote.kind === 'captain') {
    return livingIds;
  }
  if (vote.kind === 'captainTieBreak') {
    return vote.revoteIds ? livingIds.filter((id) => vote.revoteIds!.includes(id)) : [];
  }
  const base = vote.revoteIds ? livingIds.filter((id) => vote.revoteIds!.includes(id)) : livingIds;
  return tableRule(state, 'allowNoLynch') ? [...base, 'none'] : base;
}

/** Mutates the given cloned state to open a vote and stop the debate timer. */
export function openVote(
  state: RoomState,
  kind: AutoVote['kind'],
  revoteIds: string[] | null = null
): void {
  const auto = state.auto ?? (state.auto = emptyAutoState());
  auto.seq += 1;
  auto.vote = {
    kind,
    ballots: {},
    revoteIds,
    round: kind === 'captain' && revoteIds ? 2 : 1,
  };
  state.timer.running = false;
  state.timer.endsAtMs = null;
}

/** Starts (or resumes) the debate timer on the given cloned state. */
export function startDebateTimer(state: RoomState, now: number): void {
  const secs = state.timer.remainingSeconds > 0 ? state.timer.remainingSeconds : state.timer.baseSeconds;
  state.timer.remainingSeconds = secs;
  state.timer.running = true;
  state.timer.endsAtMs = now + secs * 1000;
}

/** Counts the open vote's ballots, records lastVote, and applies the outcome. */
export function closeVote(
  state: RoomState,
  now: number,
  rng: () => number = Math.random
): RoomState {
  const vote = state.auto?.vote;
  if (!vote) return state;

  const working = structuredClone(state);
  const auto = working.auto!;
  auto.lastVote = { kind: vote.kind, ballots: { ...vote.ballots } };
  auto.vote = null;

  let next: RoomState;

  if (vote.kind === 'captain') {
    const counts: Record<string, number> = {};
    for (const targetId of Object.values(vote.ballots)) {
      counts[targetId] = (counts[targetId] ?? 0) + 1;
    }
    const entries = Object.entries(counts);
    if (entries.length === 0) {
      next = applyGmAction(working, { type: 'SKIP_CAPTAIN' }).nextState;
    } else {
      const top = Math.max(...entries.map(([, c]) => c));
      const tiedIds = entries.filter(([, c]) => c === top).map(([id]) => id);
      if (tiedIds.length === 1) {
        next = applyGmAction(working, { type: 'TOGGLE_CAPTAIN', playerId: tiedIds[0] }).nextState;
      } else if (vote.round === 1) {
        openVote(working, 'captain', tiedIds);
        return working;
      } else {
        next = applyGmAction(working, { type: 'SKIP_CAPTAIN' }).nextState;
      }
    }
  } else if (vote.kind === 'captainTieBreak') {
    const captain = livingPlayers(working).find((p) => p.isCaptain);
    const pick = captain ? vote.ballots[captain.id] : undefined;
    next =
      pick && pick !== 'none'
        ? applyGmAction(working, { type: 'LYNCH_PLAYER', playerId: pick }).nextState
        : applyGmAction(working, { type: 'SKIP_VOTE_TO_NIGHT', reason: 'tie' }).nextState;
  } else {
    // lynch
    const living = livingPlayers(working);
    const scapegoatVoters = activeScapegoatVoters(working);
    const canVote = (p: Player) =>
      !p.revealed && (!scapegoatVoters || scapegoatVoters.includes(p.id));
    const captain = living.find((p) => p.isCaptain) ?? null;
    const votingCaptain = captain && canVote(captain) ? captain : null;

    const votes: Record<string, number> = {};
    let noneCount = 0;
    for (const [voterId, targetId] of Object.entries(vote.ballots)) {
      if (targetId === 'none') {
        noneCount += 1;
      } else if (voterId !== votingCaptain?.id) {
        votes[targetId] = (votes[targetId] ?? 0) + 1;
      }
    }
    const rawCaptainPick = votingCaptain ? vote.ballots[votingCaptain.id] : undefined;
    const captainPick = rawCaptainPick && rawCaptainPick !== 'none' ? rawCaptainPick : null;
    const scapegoat = !working.powersLost
      ? (living.find((p) => p.role === 'scapegoat' && hasOwnPower(working, p)) ?? null)
      : null;

    const result = computeVoteState({
      players: living,
      votes,
      captainPick,
      ravenMarkId: working.ravenMarkId ?? null,
      scapegoat,
      scapegoatVoters,
      revoteIds: vote.revoteIds,
      tieVote: tableRule(working, 'tieVote'),
      captainVoteWeight: tableRule(working, 'captainVoteWeight'),
    });

    const allowNoLynch = tableRule(working, 'allowNoLynch');
    if (allowNoLynch && noneCount > result.top) {
      next = applyGmAction(working, { type: 'SKIP_VOTE_TO_NIGHT', reason: 'skip' }).nextState;
    } else {
      switch (result.outcome.kind) {
        case 'winner':
          next = applyGmAction(working, {
            type: 'LYNCH_PLAYER',
            playerId: result.outcome.winner.id,
          }).nextState;
          break;
        case 'scapegoat':
          next = applyGmAction(working, { type: 'SCAPEGOAT_TIE' }).nextState;
          break;
        case 'revote':
          openVote(
            working,
            'lynch',
            result.outcome.tied.map((p) => p.id)
          );
          return working;
        case 'captain':
          openVote(
            working,
            'captainTieBreak',
            result.outcome.tied.map((p) => p.id)
          );
          return working;
        case 'nobody':
        case 'none': {
          const noCandidateBallot = Object.values(vote.ballots).every((t) => t === 'none');
          const reason = noCandidateBallot && allowNoLynch ? 'skip' : 'tie';
          next = applyGmAction(working, { type: 'SKIP_VOTE_TO_NIGHT', reason }).nextState;
          break;
        }
      }
    }
  }

  if (next.phase !== 'GAME_OVER' && wolvesHaveParity(next)) {
    next = applyGmAction(next, { type: 'DECLARE_WOLF_WIN' }).nextState;
  }

  if (next.phase === 'DAY_DEBATE' && !next.auto?.vote) {
    const out = structuredClone(next);
    startDebateTimer(out, now);
    return out;
  }

  if (next.phase === 'NIGHT') {
    const out = structuredClone(next);
    if (!out.auto) out.auto = emptyAutoState();
    startStep(out, now, rng);
    return out;
  }

  return next;
}

/** Handles host-only table controls in NO_GM mode. */
export function applyHostTable(
  state: RoomState,
  action: HostTableAction,
  now: number,
  rng: () => number = Math.random
): { nextState: RoomState; error?: string } {
  if (roomMode(state) !== 'NO_GM') {
    return { nextState: state, error: 'Not in No Game Master mode.' };
  }

  if (action.type === 'OPEN_VOTE') {
    if (state.phase !== 'DAY_DEBATE' || state.auto?.vote) {
      return { nextState: state, error: 'No vote to open now.' };
    }
    const next = structuredClone(state);
    openVote(next, next.captainSettled ? 'lynch' : 'captain');
    return { nextState: next };
  }

  // action.type === 'CLOSE_VOTE'
  if (state.phase !== 'DAY_DEBATE' || !state.auto?.vote) {
    return { nextState: state, error: 'No vote is open.' };
  }
  return { nextState: closeVote(state, now, rng) };
}
