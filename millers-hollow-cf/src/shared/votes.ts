import type { Player, RoomState, TableRules } from './types';

export type VoteOutcome =
  | { kind: 'none' }
  | { kind: 'winner'; winner: Player; brokenByCaptain: boolean }
  | { kind: 'scapegoat'; tied: Player[]; scapegoat: Player }
  | { kind: 'nobody'; tied: Player[]; secondTie?: boolean; noCaptain?: boolean }
  | { kind: 'revote'; tied: Player[] }
  | { kind: 'captain'; tied: Player[]; captain: Player };

export interface VoteStateInput {
  /** Living non-host players. */
  players: Player[];
  votes: Record<string, number>;
  captainPick: string | null;
  ravenMarkId?: string | null;
  /** Living Scapegoat when village powers are intact, else null. */
  scapegoat?: Player | null;
  /** Living player ids allowed to vote today (Scapegoat rule), or null if unrestricted. */
  scapegoatVoters?: string[] | null;
  /** Candidate ids during a revote, or null on the first count. */
  revoteIds?: string[] | null;
  tieVote: NonNullable<TableRules['tieVote']>;
  captainVoteWeight: NonNullable<TableRules['captainVoteWeight']>;
}

export interface VoteStateResult {
  candidates: Player[];
  /** Living Captain allowed to vote today (null if no Captain, revealed Idiot, or barred by Scapegoat). */
  votingCaptain: Player | null;
  handsAvailable: number;
  handsCounted: number;
  tallies: Record<string, number>;
  top: number;
  outcome: VoteOutcome;
}

/** Returns the Scapegoat's voter allow-list when it applies to the current round, else null. */
export function activeScapegoatVoters(
  state: Pick<RoomState, 'round' | 'scapegoatVoters' | 'scapegoatVotersRound'>
): string[] | null {
  if (!state.scapegoatVoters) return null;
  if (state.scapegoatVotersRound != null && state.round !== state.scapegoatVotersRound) return null;
  return state.scapegoatVoters;
}

/** Pure vote tally and tie resolution used by VoteCounter and tested directly. */
export function computeVoteState({
  players,
  votes,
  captainPick,
  ravenMarkId = null,
  scapegoat = null,
  scapegoatVoters = null,
  revoteIds = null,
  tieVote,
  captainVoteWeight,
}: VoteStateInput): VoteStateResult {
  const canVote = (p: Player) => !p.revealed && (!scapegoatVoters || scapegoatVoters.includes(p.id));
  const captain = players.find((p) => p.isCaptain) ?? null;
  const votingCaptain = captain && canVote(captain) ? captain : null;
  const handsAvailable = players.filter((p) => canVote(p) && p.id !== votingCaptain?.id).length;

  const candidates = revoteIds ? players.filter((p) => revoteIds.includes(p.id)) : players;
  const effectiveCaptainPick =
    votingCaptain && captainPick && candidates.some((p) => p.id === captainPick) ? captainPick : null;

  const tallies: Record<string, number> = {};
  let handsCounted = 0;
  for (const p of candidates) {
    const raw = votes[p.id] ?? 0;
    handsCounted += raw;
    tallies[p.id] =
      raw + (effectiveCaptainPick === p.id ? captainVoteWeight : 0) + (ravenMarkId === p.id ? 2 : 0);
  }

  const top = Math.max(0, ...candidates.map((p) => tallies[p.id] ?? 0));
  const leaders = top > 0 ? candidates.filter((p) => tallies[p.id] === top) : [];

  let outcome: VoteOutcome;
  if (leaders.length === 0) {
    outcome = { kind: 'none' };
  } else if (leaders.length === 1) {
    outcome = { kind: 'winner', winner: leaders[0], brokenByCaptain: false };
  } else if (captainVoteWeight === 1 && effectiveCaptainPick && leaders.some((p) => p.id === effectiveCaptainPick)) {
    outcome = {
      kind: 'winner',
      winner: leaders.find((p) => p.id === effectiveCaptainPick)!,
      brokenByCaptain: true,
    };
  } else if (scapegoat) {
    outcome = { kind: 'scapegoat', tied: leaders, scapegoat };
  } else if (tieVote === 'revote') {
    outcome = revoteIds
      ? { kind: 'nobody', tied: leaders, secondTie: true }
      : { kind: 'revote', tied: leaders };
  } else if (tieVote === 'captain') {
    outcome = votingCaptain
      ? { kind: 'captain', tied: leaders, captain: votingCaptain }
      : { kind: 'nobody', tied: leaders, noCaptain: true };
  } else {
    outcome = { kind: 'nobody', tied: leaders };
  }

  return { candidates, votingCaptain, handsAvailable, handsCounted, tallies, top, outcome };
}
