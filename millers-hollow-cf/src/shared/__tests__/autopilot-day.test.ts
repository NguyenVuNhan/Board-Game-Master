import { describe, expect, it } from 'vitest';
import {
  applyHostTable,
  applyPlayerAction,
  autoAfterChange,
  autoTick,
  eligibleVoterIds,
  nextWakeAt,
  voteCandidates,
} from '../autopilot';
import { createInitialRoomState } from '../engine';
import type { Player, RoleId, RoomState } from '../types';

const rngZero = () => 0;

function makePlayer(
  id: string,
  role: RoleId,
  opts: Partial<Pick<Player, 'alive' | 'isCaptain' | 'revealed'>> = {}
): Player {
  return {
    id,
    name: id.toUpperCase(),
    role,
    alive: opts.alive ?? true,
    isCaptain: opts.isCaptain ?? false,
    loverId: null,
    connected: true,
    isHost: false,
    ...(opts.revealed ? { revealed: true } : {}),
  };
}

function makeNoGmDayState(opts: {
  players: Player[];
  captainSettled?: boolean;
  round?: number;
  ravenMarkId?: string | null;
  scapegoatVoters?: string[] | null;
  scapegoatVotersRound?: number | null;
  tableRules?: RoomState['tableRules'];
  now?: number;
}): RoomState {
  const base = createInitialRoomState('DAY');
  base.hostId = opts.players[0]?.id ?? 'h';
  base.mode = 'NO_GM';
  base.phase = 'DAY_DEBATE';
  base.round = opts.round ?? 1;
  base.players = opts.players;
  base.captainSettled = opts.captainSettled ?? false;
  base.ravenMarkId = opts.ravenMarkId ?? null;
  base.scapegoatVoters = opts.scapegoatVoters ?? null;
  base.scapegoatVotersRound = opts.scapegoatVotersRound ?? null;
  base.tableRules = opts.tableRules ?? {};
  base.timer = {
    baseSeconds: 180,
    autoDecrease: false,
    remainingSeconds: 180,
    running: false,
    endsAtMs: null,
  };

  const prev = structuredClone(base);
  prev.phase = 'NIGHT';
  return autoAfterChange(prev, base, opts.now ?? 1000, rngZero);
}

describe('Autopilot day', () => {
  it('opens a captain vote on the first day, then starts the debate timer once a Captain is elected', () => {
    const start = 1000;
    let state = makeNoGmDayState({
      players: [
        makePlayer('h', 'villager'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'seer'),
        makePlayer('p3', 'villager'),
      ],
      captainSettled: false,
      now: start,
    });

    expect(state.auto?.vote?.kind).toBe('captain');
    expect(state.auto?.seq).toBe(1);
    expect(state.timer.running).toBe(false);

    const seq = state.auto!.seq;
    state = applyPlayerAction(state, 'h', { type: 'BALLOT', seq, targetId: 'p2' }, start + 100, rngZero).nextState;
    state = applyPlayerAction(state, 'p1', { type: 'BALLOT', seq, targetId: 'p2' }, start + 200, rngZero).nextState;
    state = applyPlayerAction(state, 'p2', { type: 'BALLOT', seq, targetId: 'p2' }, start + 300, rngZero).nextState;
    expect(state.auto?.vote).not.toBeNull();

    const electedAt = start + 400;
    const res = applyPlayerAction(state, 'p3', { type: 'BALLOT', seq, targetId: 'h' }, electedAt, rngZero);
    expect(res.error).toBeUndefined();
    expect(res.nextState.captainSettled).toBe(true);
    expect(res.nextState.players.find((p) => p.id === 'p2')?.isCaptain).toBe(true);
    expect(res.nextState.auto?.vote).toBeNull();
    expect(res.nextState.timer.running).toBe(true);
    expect(res.nextState.timer.endsAtMs).toBe(electedAt + 180_000);
    expect(nextWakeAt(res.nextState)).toBe(electedAt + 180_000);
  });

  it('a tied captain vote revotes among the tied, then a second tie elects nobody', () => {
    let state = makeNoGmDayState({
      players: [
        makePlayer('h', 'villager'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'seer'),
        makePlayer('p3', 'villager'),
      ],
      captainSettled: false,
    });

    const seq1 = state.auto!.seq;
    state = applyPlayerAction(state, 'h', { type: 'BALLOT', seq: seq1, targetId: 'h' }, 1100, rngZero).nextState;
    state = applyPlayerAction(state, 'p1', { type: 'BALLOT', seq: seq1, targetId: 'h' }, 1200, rngZero).nextState;
    state = applyPlayerAction(state, 'p2', { type: 'BALLOT', seq: seq1, targetId: 'p2' }, 1300, rngZero).nextState;
    state = applyPlayerAction(state, 'p3', { type: 'BALLOT', seq: seq1, targetId: 'p2' }, 1400, rngZero).nextState;

    expect(state.auto?.vote?.kind).toBe('captain');
    expect(state.auto?.vote?.round).toBe(2);
    expect(state.auto?.vote?.revoteIds).toEqual(['h', 'p2']);
    expect(state.auto?.seq).toBe(seq1 + 1);

    const seq2 = state.auto!.seq;
    state = applyPlayerAction(state, 'h', { type: 'BALLOT', seq: seq2, targetId: 'h' }, 2100, rngZero).nextState;
    state = applyPlayerAction(state, 'p1', { type: 'BALLOT', seq: seq2, targetId: 'h' }, 2200, rngZero).nextState;
    state = applyPlayerAction(state, 'p2', { type: 'BALLOT', seq: seq2, targetId: 'p2' }, 2300, rngZero).nextState;
    state = applyPlayerAction(state, 'p3', { type: 'BALLOT', seq: seq2, targetId: 'p2' }, 2400, rngZero).nextState;

    expect(state.captainSettled).toBe(true);
    expect(state.players.some((p) => p.isCaptain)).toBe(false);
    expect(state.auto?.vote).toBeNull();
    expect(state.timer.running).toBe(true);
  });

  it('closes the lynch vote as soon as every eligible voter has voted and lynches the top', () => {
    let state = makeNoGmDayState({
      players: [
        makePlayer('h', 'villager'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'seer'),
        makePlayer('p3', 'villager'),
      ],
      captainSettled: true,
    });
    state = applyHostTable(state, { type: 'OPEN_VOTE' }, 2000, rngZero).nextState;
    expect(state.auto?.vote?.kind).toBe('lynch');
    expect(state.timer.running).toBe(false);

    const seq = state.auto!.seq;
    state = applyPlayerAction(state, 'h', { type: 'BALLOT', seq, targetId: 'p1' }, 2100, rngZero).nextState;
    state = applyPlayerAction(state, 'p1', { type: 'BALLOT', seq, targetId: 'p2' }, 2200, rngZero).nextState;
    state = applyPlayerAction(state, 'p2', { type: 'BALLOT', seq, targetId: 'p1' }, 2300, rngZero).nextState;
    expect(state.auto?.vote).not.toBeNull();

    const after = applyPlayerAction(state, 'p3', { type: 'BALLOT', seq, targetId: 'p1' }, 2400, rngZero).nextState;
    expect(after.players.find((p) => p.id === 'p1')?.alive).toBe(false);
    expect(after.auto?.vote).toBeNull();
  });

  it('weights the Captain ballot by captainVoteWeight and the Raven mark by 2', () => {
    let state = makeNoGmDayState({
      players: [
        makePlayer('h', 'villager', { isCaptain: true }),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'seer'),
        makePlayer('p3', 'villager'),
        makePlayer('p4', 'villager'),
      ],
      captainSettled: true,
      ravenMarkId: 'p2',
      tableRules: { captainVoteWeight: 2, allowNoLynch: false },
    });
    state = applyHostTable(state, { type: 'OPEN_VOTE' }, 2000, rngZero).nextState;
    const seq = state.auto!.seq;

    // p2 gets 1 ballot (p3) + 2 Raven mark = 3
    // p3 gets 3 ballots (p1, p2, p4) + 0 = 3? No, let's give p3 2 ballots + Captain (2) = 4 > 3
    state = applyPlayerAction(state, 'p1', { type: 'BALLOT', seq, targetId: 'p3' }, 2100, rngZero).nextState;
    state = applyPlayerAction(state, 'p2', { type: 'BALLOT', seq, targetId: 'p3' }, 2200, rngZero).nextState;
    state = applyPlayerAction(state, 'p3', { type: 'BALLOT', seq, targetId: 'p2' }, 2300, rngZero).nextState;
    state = applyPlayerAction(state, 'p4', { type: 'BALLOT', seq, targetId: 'h' }, 2400, rngZero).nextState;
    const after = applyPlayerAction(state, 'h', { type: 'BALLOT', seq, targetId: 'p3' }, 2500, rngZero).nextState;

    expect(after.players.find((p) => p.id === 'p3')?.alive).toBe(false);
    expect(after.players.find((p) => p.id === 'p2')?.alive).toBe(true);
  });

  it('rejects ballots from players who may not vote', () => {
    let state = makeNoGmDayState({
      players: [
        makePlayer('h', 'villager'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'village_idiot', { revealed: true }),
        makePlayer('p3', 'villager', { alive: false }),
        makePlayer('p4', 'villager'),
        makePlayer('p5', 'villager'),
      ],
      captainSettled: true,
      round: 2,
      scapegoatVoters: ['h', 'p1', 'p2', 'p4'],
      scapegoatVotersRound: 2,
    });
    state = applyHostTable(state, { type: 'OPEN_VOTE' }, 2000, rngZero).nextState;
    const seq = state.auto!.seq;
    expect(eligibleVoterIds(state, state.auto!.vote!)).toEqual(['h', 'p1', 'p4']);

    // Dead player
    expect(applyPlayerAction(state, 'p3', { type: 'BALLOT', seq, targetId: 'p1' }, 2100, rngZero).error).toBe(
      'You cannot vote this time.'
    );
    // Revealed Village Idiot
    expect(applyPlayerAction(state, 'p2', { type: 'BALLOT', seq, targetId: 'p1' }, 2100, rngZero).error).toBe(
      'You cannot vote this time.'
    );
    // Barred by Scapegoat
    expect(applyPlayerAction(state, 'p5', { type: 'BALLOT', seq, targetId: 'p1' }, 2100, rngZero).error).toBe(
      'You cannot vote this time.'
    );
    // Stale seq
    expect(applyPlayerAction(state, 'h', { type: 'BALLOT', seq: seq - 1, targetId: 'p1' }, 2100, rngZero).error).toBe(
      'This vote is closed.'
    );
    // Self-lynch
    expect(applyPlayerAction(state, 'h', { type: 'BALLOT', seq, targetId: 'h' }, 2100, rngZero).error).toBe(
      'Pick one of the candidates.'
    );

    // Close the vote, then reject a late ballot
    const closed = applyHostTable(state, { type: 'CLOSE_VOTE' }, 2200, rngZero).nextState;
    expect(applyPlayerAction(closed, 'h', { type: 'BALLOT', seq, targetId: 'p1' }, 2300, rngZero).error).toBe(
      'This vote is closed.'
    );
  });

  it('allowNoLynch: a strict majority for none spares everyone', () => {
    let state = makeNoGmDayState({
      players: [
        makePlayer('h', 'villager'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'seer'),
        makePlayer('p3', 'villager'),
      ],
      captainSettled: true,
      tableRules: { allowNoLynch: true },
    });
    state = applyHostTable(state, { type: 'OPEN_VOTE' }, 2000, rngZero).nextState;
    const seq = state.auto!.seq;

    state = applyPlayerAction(state, 'h', { type: 'BALLOT', seq, targetId: 'none' }, 2100, rngZero).nextState;
    state = applyPlayerAction(state, 'p1', { type: 'BALLOT', seq, targetId: 'none' }, 2200, rngZero).nextState;
    state = applyPlayerAction(state, 'p2', { type: 'BALLOT', seq, targetId: 'none' }, 2300, rngZero).nextState;
    const after = applyPlayerAction(state, 'p3', { type: 'BALLOT', seq, targetId: 'p1' }, 2400, rngZero).nextState;

    expect(after.players.every((p) => p.alive)).toBe(true);
    expect(after.phase).toBe('NIGHT');
    expect(after.round).toBe(2);
  });

  it('tieVote revote then second tie: nobody dies', () => {
    let state = makeNoGmDayState({
      players: [
        makePlayer('h', 'villager'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'seer'),
        makePlayer('p3', 'villager'),
      ],
      captainSettled: true,
      tableRules: { tieVote: 'revote', allowNoLynch: false },
    });
    state = applyHostTable(state, { type: 'OPEN_VOTE' }, 2000, rngZero).nextState;
    const seq1 = state.auto!.seq;

    state = applyPlayerAction(state, 'h', { type: 'BALLOT', seq: seq1, targetId: 'p1' }, 2100, rngZero).nextState;
    state = applyPlayerAction(state, 'p2', { type: 'BALLOT', seq: seq1, targetId: 'p1' }, 2200, rngZero).nextState;
    state = applyPlayerAction(state, 'p1', { type: 'BALLOT', seq: seq1, targetId: 'p2' }, 2300, rngZero).nextState;
    state = applyPlayerAction(state, 'p3', { type: 'BALLOT', seq: seq1, targetId: 'p2' }, 2400, rngZero).nextState;

    expect(state.auto?.vote?.kind).toBe('lynch');
    expect(state.auto?.vote?.revoteIds).toEqual(['p1', 'p2']);

    const seq2 = state.auto!.seq;
    state = applyPlayerAction(state, 'h', { type: 'BALLOT', seq: seq2, targetId: 'p1' }, 3100, rngZero).nextState;
    state = applyPlayerAction(state, 'p2', { type: 'BALLOT', seq: seq2, targetId: 'p1' }, 3200, rngZero).nextState;
    state = applyPlayerAction(state, 'p1', { type: 'BALLOT', seq: seq2, targetId: 'p2' }, 3300, rngZero).nextState;
    const after = applyPlayerAction(state, 'p3', { type: 'BALLOT', seq: seq2, targetId: 'p2' }, 3400, rngZero).nextState;

    expect(after.players.every((p) => p.alive)).toBe(true);
    expect(after.phase).toBe('NIGHT');
  });

  it('tieVote captain: only the Captain breaks the tie', () => {
    let state = makeNoGmDayState({
      players: [
        makePlayer('h', 'villager', { isCaptain: true }),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'seer'),
        makePlayer('p3', 'villager'),
        makePlayer('p4', 'villager'),
      ],
      captainSettled: true,
      tableRules: { tieVote: 'captain', captainVoteWeight: 1 },
    });
    state = applyHostTable(state, { type: 'OPEN_VOTE' }, 2000, rngZero).nextState;
    const seq1 = state.auto!.seq;

    // The Captain backs p4, outside the p1/p2 tie, so the tie goes back to the Captain.
    state = applyPlayerAction(state, 'h', { type: 'BALLOT', seq: seq1, targetId: 'p4' }, 2100, rngZero).nextState;
    state = applyPlayerAction(state, 'p1', { type: 'BALLOT', seq: seq1, targetId: 'p2' }, 2200, rngZero).nextState;
    state = applyPlayerAction(state, 'p2', { type: 'BALLOT', seq: seq1, targetId: 'p1' }, 2300, rngZero).nextState;
    state = applyPlayerAction(state, 'p3', { type: 'BALLOT', seq: seq1, targetId: 'p1' }, 2400, rngZero).nextState;
    state = applyPlayerAction(state, 'p4', { type: 'BALLOT', seq: seq1, targetId: 'p2' }, 2500, rngZero).nextState;

    expect(state.auto?.vote?.kind).toBe('captainTieBreak');
    expect(eligibleVoterIds(state, state.auto!.vote!)).toEqual(['h']);
    expect(voteCandidates(state, state.auto!.vote!)).toEqual(['p1', 'p2']);

    const seq2 = state.auto!.seq;
    expect(applyPlayerAction(state, 'p1', { type: 'BALLOT', seq: seq2, targetId: 'p2' }, 3100, rngZero).error).toBe(
      'You cannot vote this time.'
    );
    const after = applyPlayerAction(state, 'h', { type: 'BALLOT', seq: seq2, targetId: 'p2' }, 3200, rngZero).nextState;
    expect(after.players.find((p) => p.id === 'p2')?.alive).toBe(false);
  });

  it('a living Scapegoat dies on a tie', () => {
    let state = makeNoGmDayState({
      players: [
        makePlayer('h', 'villager'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'seer'),
        makePlayer('p3', 'villager'),
        makePlayer('p4', 'scapegoat'),
      ],
      captainSettled: true,
      tableRules: { tieVote: 'nobody', allowNoLynch: false },
    });
    state = applyHostTable(state, { type: 'OPEN_VOTE' }, 2000, rngZero).nextState;
    const seq = state.auto!.seq;

    state = applyPlayerAction(state, 'h', { type: 'BALLOT', seq, targetId: 'p1' }, 2100, rngZero).nextState;
    state = applyPlayerAction(state, 'p2', { type: 'BALLOT', seq, targetId: 'p1' }, 2200, rngZero).nextState;
    state = applyPlayerAction(state, 'p1', { type: 'BALLOT', seq, targetId: 'p2' }, 2300, rngZero).nextState;
    state = applyPlayerAction(state, 'p3', { type: 'BALLOT', seq, targetId: 'p2' }, 2400, rngZero).nextState;
    const after = applyPlayerAction(state, 'p4', { type: 'BALLOT', seq, targetId: 'h' }, 2500, rngZero).nextState;

    expect(after.players.find((p) => p.id === 'p4')?.alive).toBe(false);
    expect(after.players.find((p) => p.id === 'p1')?.alive).toBe(true);
    expect(after.players.find((p) => p.id === 'p2')?.alive).toBe(true);
  });

  it('only the dying Hunter can RESOLVE their shot', () => {
    const state = createInitialRoomState('HUNT');
    state.hostId = 'h';
    state.mode = 'NO_GM';
    state.phase = 'DAWN_RESOLVE';
    state.round = 1;
    state.players = [
      makePlayer('h', 'villager'),
      makePlayer('p1', 'werewolf'),
      makePlayer('p2', 'hunter', { alive: false }),
      makePlayer('p3', 'villager'),
    ];
    state.pendingResolutions = [{ type: 'HUNTER_SHOT', playerId: 'p2' }];

    const wrong = applyPlayerAction(
      state,
      'p1',
      { type: 'RESOLVE', action: { type: 'RESOLVE_CHAIN', targetId: 'p3' } },
      2000,
      rngZero
    );
    expect(wrong.error).toBe('Not your choice to make.');
    expect(wrong.nextState).toBe(state);

    const right = applyPlayerAction(
      state,
      'p2',
      { type: 'RESOLVE', action: { type: 'RESOLVE_CHAIN', targetId: 'p3' } },
      2100,
      rngZero
    );
    expect(right.error).toBeUndefined();
    expect(right.nextState.players.find((p) => p.id === 'p3')?.alive).toBe(false);
  });

  it('JUDGE_SIGNAL from a non-Judge is a silent decoy; from the Judge it arms a second vote', () => {
    let state = makeNoGmDayState({
      players: [
        makePlayer('h', 'villager'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'stuttering_judge'),
        makePlayer('p3', 'villager'),
      ],
      captainSettled: true,
      tableRules: { allowNoLynch: false },
    });

    const decoy = applyPlayerAction(state, 'h', { type: 'JUDGE_SIGNAL' }, 1500, rngZero);
    expect(decoy.error).toBeUndefined();
    expect(decoy.nextState).toBe(state);
    expect(decoy.nextState.judgeArmed).toBeFalsy();

    const armed = applyPlayerAction(state, 'p2', { type: 'JUDGE_SIGNAL' }, 1600, rngZero);
    expect(armed.error).toBeUndefined();
    expect(armed.nextState.judgeArmed).toBe(true);

    // Complete a lynch vote: Judge's second vote keeps the game in DAY_DEBATE and starts the timer
    state = applyHostTable(armed.nextState, { type: 'OPEN_VOTE' }, 2000, rngZero).nextState;
    const seq = state.auto!.seq;
    state = applyPlayerAction(state, 'h', { type: 'BALLOT', seq, targetId: 'p3' }, 2100, rngZero).nextState;
    state = applyPlayerAction(state, 'p1', { type: 'BALLOT', seq, targetId: 'p3' }, 2200, rngZero).nextState;
    state = applyPlayerAction(state, 'p2', { type: 'BALLOT', seq, targetId: 'p3' }, 2300, rngZero).nextState;
    const after = applyPlayerAction(state, 'p3', { type: 'BALLOT', seq, targetId: 'h' }, 2400, rngZero).nextState;

    expect(after.phase).toBe('DAY_DEBATE');
    expect(after.judgeUsed).toBe(true);
    expect(after.judgeArmed).toBe(false);
    expect(after.timer.running).toBe(true);
  });

  it('SELF_DESTRUCT from a non-wolf is a silent decoy', () => {
    const state = makeNoGmDayState({
      players: [
        makePlayer('h', 'villager'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'seer'),
        makePlayer('p3', 'villager'),
      ],
      captainSettled: true,
      tableRules: { wolfSelfDestruct: true },
    });

    const decoy = applyPlayerAction(state, 'h', { type: 'SELF_DESTRUCT' }, 1500, rngZero);
    expect(decoy.error).toBeUndefined();
    expect(decoy.nextState).toBe(state);

    const boom = applyPlayerAction(state, 'p1', { type: 'SELF_DESTRUCT' }, 1600, rngZero);
    expect(boom.error).toBeUndefined();
    expect(boom.nextState.players.find((p) => p.id === 'p1')?.alive).toBe(false);
    expect(boom.nextState.players.find((p) => p.id === 'p1')?.revealed).toBe(true);
  });

  it('declares the pack winner at dawn on parity', () => {
    const state = makeNoGmDayState({
      players: [
        makePlayer('h', 'villager'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'werewolf'),
        makePlayer('p3', 'villager'),
      ],
      captainSettled: true,
    });

    expect(state.phase).toBe('GAME_OVER');
    expect(state.winner?.team).toBe('WEREWOLF');
  });

  it('the debate timer running out opens the lynch vote', () => {
    const start = 1000;
    const state = makeNoGmDayState({
      players: [
        makePlayer('h', 'villager'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'seer'),
        makePlayer('p3', 'villager'),
      ],
      captainSettled: true,
      now: start,
    });

    expect(state.timer.running).toBe(true);
    expect(state.timer.endsAtMs).toBe(start + 180_000);

    const before = autoTick(state, start + 179_999, rngZero);
    expect(before).toBe(state);

    const after = autoTick(state, start + 180_000, rngZero);
    expect(after.auto?.vote?.kind).toBe('lynch');
    expect(after.timer.running).toBe(false);
    expect(after.timer.endsAtMs).toBeNull();
  });

  it('writes lastVote with every ballot once the vote closes, never before', () => {
    let state = makeNoGmDayState({
      players: [
        makePlayer('h', 'villager'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'seer'),
        makePlayer('p3', 'villager'),
      ],
      captainSettled: true,
    });
    state = applyHostTable(state, { type: 'OPEN_VOTE' }, 2000, rngZero).nextState;
    const seq = state.auto!.seq;

    state = applyPlayerAction(state, 'h', { type: 'BALLOT', seq, targetId: 'p1' }, 2100, rngZero).nextState;
    state = applyPlayerAction(state, 'p1', { type: 'BALLOT', seq, targetId: 'p2' }, 2200, rngZero).nextState;
    state = applyPlayerAction(state, 'p2', { type: 'BALLOT', seq, targetId: 'p1' }, 2300, rngZero).nextState;
    expect(state.auto?.lastVote).toBeNull();

    const closed = applyPlayerAction(state, 'p3', { type: 'BALLOT', seq, targetId: 'p1' }, 2400, rngZero).nextState;
    expect(closed.auto?.vote).toBeNull();
    expect(closed.auto?.lastVote).toEqual({
      kind: 'lynch',
      ballots: { h: 'p1', p1: 'p2', p2: 'p1', p3: 'p1' },
    });
  });
});
