import { describe, expect, it } from 'vitest';
import { applyGmAction, createInitialRoomState } from '../engine';
import { projectStateFor } from '../projection';
import { tableRule } from '../tableRules';
import type { GmAction, Player, RoleId, RoomState } from '../types';
import { computeVoteState } from '../votes';

function seat(id: string, role: RoleId, extra: Partial<Player> = {}): Player {
  return { id, name: id, role, alive: true, isCaptain: false, loverId: null, connected: true, isHost: false, ...extra };
}

function makeRoom(players: Player[], extra: Partial<RoomState> = {}): RoomState {
  const s = createInitialRoomState('MH-VOT');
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

const living = (s: RoomState) => s.players.filter((p) => !p.isHost && p.alive);

describe('tieVote', () => {
  it('defaults to nobody dying on a tie and logs a tie on SKIP_VOTE_TO_NIGHT', () => {
    const day = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('v1', 'villager', { isCaptain: true }),
        seat('v2', 'villager'),
        seat('v3', 'villager'),
        seat('v4', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 1 }
    );
    expect(tableRule(day, 'tieVote')).toBe('nobody');

    const res = computeVoteState({
      players: living(day),
      votes: { v2: 2, v3: 2 },
      captainPick: null,
      tieVote: tableRule(day, 'tieVote'),
      captainVoteWeight: tableRule(day, 'captainVoteWeight'),
    });
    expect(res.outcome.kind).toBe('nobody');

    const next = run(day, { type: 'SKIP_VOTE_TO_NIGHT' });
    expect(next.phase).toBe('NIGHT');
    expect(next.round).toBe(2);
    expect(next.chronicle.at(-1)?.text).toBe('Day vote ended in a tie — no one was eliminated.');
  });

  it('revote limits the second count to tied players once, then nobody dies on a second tie', () => {
    const day = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
        seat('v3', 'villager'),
        seat('v4', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { tieVote: 'revote' } }
    );

    const first = computeVoteState({
      players: living(day),
      votes: { v1: 2, v2: 2 },
      captainPick: null,
      tieVote: tableRule(day, 'tieVote'),
      captainVoteWeight: tableRule(day, 'captainVoteWeight'),
    });
    expect(first.outcome.kind).toBe('revote');
    if (first.outcome.kind !== 'revote') throw new Error('expected revote');
    const tiedIds = first.outcome.tied.map((p) => p.id);
    expect(tiedIds).toEqual(['v1', 'v2']);

    // Revote breaks the tie -> winner
    const broken = computeVoteState({
      players: living(day),
      votes: { v1: 3, v2: 2 },
      captainPick: null,
      revoteIds: tiedIds,
      tieVote: tableRule(day, 'tieVote'),
      captainVoteWeight: tableRule(day, 'captainVoteWeight'),
    });
    expect(broken.candidates.map((p) => p.id)).toEqual(['v1', 'v2']);
    expect(broken.handsAvailable).toBe(5);
    expect(broken.outcome).toMatchObject({ kind: 'winner', winner: { id: 'v1' } });

    // Second tie -> nobody dies
    const secondTie = computeVoteState({
      players: living(day),
      votes: { v1: 2, v2: 2 },
      captainPick: null,
      revoteIds: tiedIds,
      tieVote: tableRule(day, 'tieVote'),
      captainVoteWeight: tableRule(day, 'captainVoteWeight'),
    });
    expect(secondTie.outcome).toMatchObject({ kind: 'nobody', secondTie: true });

    const next = run(day, { type: 'SKIP_VOTE_TO_NIGHT', reason: 'tie' });
    expect(next.phase).toBe('NIGHT');
    expect(next.chronicle.at(-1)?.text).toBe('Day vote ended in a tie — no one was eliminated.');
  });

  it('captain lets the living Captain choose among the tied players, else falls back to nobody', () => {
    const withCaptain = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('c', 'villager', { isCaptain: true }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
        seat('v3', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { tieVote: 'captain' } }
    );

    const res = computeVoteState({
      players: living(withCaptain),
      votes: { v1: 2, v2: 2 },
      captainPick: null,
      tieVote: tableRule(withCaptain, 'tieVote'),
      captainVoteWeight: tableRule(withCaptain, 'captainVoteWeight'),
    });
    expect(res.outcome).toMatchObject({ kind: 'captain', captain: { id: 'c' } });

    const lynched = run(withCaptain, { type: 'LYNCH_PLAYER', playerId: 'v1' });
    expect(lynched.players.find((p) => p.id === 'v1')!.alive).toBe(false);
    expect(lynched.phase).toBe('NIGHT');

    const noCaptain = makeRoom(
      [seat('w1', 'werewolf'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { tieVote: 'captain' } }
    );
    const fallback = computeVoteState({
      players: living(noCaptain),
      votes: { v1: 2, v2: 2 },
      captainPick: null,
      tieVote: tableRule(noCaptain, 'tieVote'),
      captainVoteWeight: tableRule(noCaptain, 'captainVoteWeight'),
    });
    expect(fallback.outcome).toMatchObject({ kind: 'nobody', noCaptain: true });
  });

  it('a living Scapegoat with powers takes precedence over tieVote', () => {
    const day = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('g', 'scapegoat'),
        seat('c', 'villager', { isCaptain: true }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { tieVote: 'captain' } }
    );

    const goat = living(day).find((p) => p.role === 'scapegoat')!;
    const withPowers = computeVoteState({
      players: living(day),
      votes: { v1: 2, v2: 2 },
      captainPick: null,
      scapegoat: day.powersLost ? null : goat,
      tieVote: tableRule(day, 'tieVote'),
      captainVoteWeight: tableRule(day, 'captainVoteWeight'),
    });
    expect(withPowers.outcome).toMatchObject({ kind: 'scapegoat', scapegoat: { id: 'g' } });

    // Once powers are lost, tieVote applies instead of the Scapegoat.
    const noPowers = computeVoteState({
      players: living(day),
      votes: { v1: 2, v2: 2 },
      captainPick: null,
      scapegoat: null,
      tieVote: tableRule(day, 'tieVote'),
      captainVoteWeight: tableRule(day, 'captainVoteWeight'),
    });
    expect(noPowers.outcome).toMatchObject({ kind: 'captain', captain: { id: 'c' } });
  });
});

describe('allowNoLynch', () => {
  it('defaults to true and allows SKIP_VOTE_TO_NIGHT with reason skip', () => {
    const day = makeRoom(
      [seat('w1', 'werewolf'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')],
      { phase: 'DAY_DEBATE', round: 1 }
    );
    expect(tableRule(day, 'allowNoLynch')).toBe(true);

    const after = run(day, { type: 'SKIP_VOTE_TO_NIGHT', reason: 'skip' });
    expect(after.phase).toBe('NIGHT');
    expect(after.round).toBe(2);
    expect(after.chronicle.at(-1)?.text).toBe('The village spared everyone — no one was eliminated.');
    expect(after.chronicle.at(-1)?.msg).toBeDefined();
  });

  it('when false, refuses SKIP_VOTE_TO_NIGHT with reason skip while still allowing ties', () => {
    const day = makeRoom(
      [seat('w1', 'werewolf'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { allowNoLynch: false } }
    );

    const refused = applyGmAction(day, { type: 'SKIP_VOTE_TO_NIGHT', reason: 'skip' });
    expect(refused.error).toBeTruthy();
    expect(refused.nextState).toBe(day);

    const onTie = run(day, { type: 'SKIP_VOTE_TO_NIGHT', reason: 'tie' });
    expect(onTie.phase).toBe('NIGHT');
    expect(onTie.chronicle.at(-1)?.text).toBe('Day vote ended in a tie — no one was eliminated.');

    const defaultReason = run(day, { type: 'SKIP_VOTE_TO_NIGHT' });
    expect(defaultReason.phase).toBe('NIGHT');
  });
});

describe('captainVoteWeight', () => {
  it('defaults to 2 votes and logs (2x vote) on election', () => {
    const day = makeRoom(
      [seat('w1', 'werewolf'), seat('c', 'villager'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')],
      { phase: 'DAY_DEBATE', round: 1 }
    );
    const elected = run(day, { type: 'TOGGLE_CAPTAIN', playerId: 'c' });
    expect(elected.chronicle.at(-1)?.text).toBe('c was elected Captain (2x vote).');

    const res = computeVoteState({
      players: living(elected),
      votes: { v2: 1 },
      captainPick: 'v1',
      tieVote: tableRule(elected, 'tieVote'),
      captainVoteWeight: tableRule(elected, 'captainVoteWeight'),
    });
    expect(res.tallies.v1).toBe(2);
    expect(res.tallies.v2).toBe(1);
    expect(res.outcome).toMatchObject({ kind: 'winner', winner: { id: 'v1' }, brokenByCaptain: false });
  });

  it('supports 1.5 vote weight and logs (1.5x vote)', () => {
    const day = makeRoom(
      [seat('w1', 'werewolf'), seat('c', 'villager'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { captainVoteWeight: 1.5 } }
    );
    const elected = run(day, { type: 'TOGGLE_CAPTAIN', playerId: 'c' });
    expect(elected.chronicle.at(-1)?.text).toBe('c was elected Captain (1.5x vote).');

    // 1.5 beats 1 villager
    const beatsOne = computeVoteState({
      players: living(elected),
      votes: { v2: 1 },
      captainPick: 'v1',
      tieVote: tableRule(elected, 'tieVote'),
      captainVoteWeight: tableRule(elected, 'captainVoteWeight'),
    });
    expect(beatsOne.tallies.v1).toBe(1.5);
    expect(beatsOne.outcome).toMatchObject({ kind: 'winner', winner: { id: 'v1' } });

    // 1.5 loses to 2 villagers
    const losesToTwo = computeVoteState({
      players: living(elected),
      votes: { v2: 2 },
      captainPick: 'v1',
      tieVote: tableRule(elected, 'tieVote'),
      captainVoteWeight: tableRule(elected, 'captainVoteWeight'),
    });
    expect(losesToTwo.tallies.v1).toBe(1.5);
    expect(losesToTwo.tallies.v2).toBe(2);
    expect(losesToTwo.outcome).toMatchObject({ kind: 'winner', winner: { id: 'v2' } });
  });

  it('supports 1 vote while still breaking ties in favour of the Captain pick', () => {
    const day = makeRoom(
      [seat('w1', 'werewolf'), seat('c', 'villager'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { captainVoteWeight: 1 } }
    );
    const elected = run(day, { type: 'TOGGLE_CAPTAIN', playerId: 'c' });
    expect(elected.chronicle.at(-1)?.text).toBe('c was elected Captain (tie-breaker).');

    // Captain (1) + 1 villager = 2 vs 2 villagers = 2 -> Captain's vote breaks the tie
    const broken = computeVoteState({
      players: living(elected),
      votes: { v1: 1, v2: 2 },
      captainPick: 'v1',
      tieVote: tableRule(elected, 'tieVote'),
      captainVoteWeight: tableRule(elected, 'captainVoteWeight'),
    });
    expect(broken.tallies.v1).toBe(2);
    expect(broken.tallies.v2).toBe(2);
    expect(broken.outcome).toMatchObject({ kind: 'winner', winner: { id: 'v1' }, brokenByCaptain: true });

    // Captain alone (1) loses to 2 villagers
    const outvoted = computeVoteState({
      players: living(elected),
      votes: { v2: 2 },
      captainPick: 'v1',
      tieVote: tableRule(elected, 'tieVote'),
      captainVoteWeight: tableRule(elected, 'captainVoteWeight'),
    });
    expect(outvoted.tallies.v1).toBe(1);
    expect(outvoted.outcome).toMatchObject({ kind: 'winner', winner: { id: 'v2' }, brokenByCaptain: false });
  });
});

describe('captainMayDestroyBadge', () => {
  it('defaults to false and refuses tearing up the badge', () => {
    const day = makeRoom(
      [seat('w1', 'werewolf'), seat('c', 'villager', { isCaptain: true }), seat('v1', 'villager'), seat('v2', 'villager')],
      { phase: 'DAY_DEBATE', round: 1, captainSettled: true }
    );
    const dawn = run(day, { type: 'LYNCH_PLAYER', playerId: 'c' });
    expect(dawn.phase).toBe('DAWN_RESOLVE');
    expect(dawn.pendingResolutions).toEqual([{ type: 'CAPTAIN_SUCCESSION', playerId: 'c' }]);

    const refused = applyGmAction(dawn, { type: 'CAPTAIN_DESTROY_BADGE' });
    expect(refused.error).toBeTruthy();
    expect(refused.nextState).toBe(dawn);

    // Naming a successor still works as before.
    const passed = run(dawn, { type: 'RESOLVE_CHAIN', targetId: 'v1' });
    expect(passed.phase).toBe('NIGHT');
    expect(passed.players.find((p) => p.id === 'v1')!.isCaptain).toBe(true);
  });

  it('when true, ends day succession with no Captain and keeps captainSettled true', () => {
    const day = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('c', 'villager', { name: 'Clara', isCaptain: true }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { captainMayDestroyBadge: true } }
    );
    const dawn = run(day, { type: 'LYNCH_PLAYER', playerId: 'c' });
    const after = run(dawn, { type: 'CAPTAIN_DESTROY_BADGE' });

    expect(after.phase).toBe('NIGHT');
    expect(after.round).toBe(2);
    expect(after.captainSettled).toBe(true);
    expect(after.players.some((p) => p.isCaptain)).toBe(false);
    expect(after.pendingResolutions).toEqual([]);
    expect(after.chainOrigin).toBeUndefined();
    expect(after.chronicle.at(-1)?.text).toBe('Clara tore up the Captain badge. The village plays on without a Captain.');
    expect(projectStateFor(after, 'gm').captainSettled).toBe(true);
  });

  it('when true, enters DAY_DEBATE with no re-election prompt after a night Captain death', () => {
    const night = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('c', 'villager', { name: 'Clara', isCaptain: true }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      {
        phase: 'NIGHT',
        round: 2,
        nightQueue: ['werewolf'],
        nightStepIndex: 0,
        tableRules: { captainMayDestroyBadge: true },
      }
    );
    const dawn = run(night, { type: 'WOLF_TARGET', playerId: 'c' }, { type: 'NEXT_NIGHT_STEP' });
    expect(dawn.phase).toBe('DAWN_RESOLVE');

    const after = run(dawn, { type: 'CAPTAIN_DESTROY_BADGE' });
    expect(after.phase).toBe('DAY_DEBATE');
    expect(after.round).toBe(2);
    expect(after.captainSettled).toBe(true);
    expect(after.players.some((p) => p.isCaptain)).toBe(false);
    expect(projectStateFor(after, 'gm').captainSettled).toBe(true);
  });

  it('refuses CAPTAIN_DESTROY_BADGE when another resolution is first or none is pending', () => {
    const day = makeRoom(
      [seat('w1', 'werewolf'), seat('h', 'hunter', { isCaptain: true }), seat('v1', 'villager'), seat('v2', 'villager')],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { captainMayDestroyBadge: true } }
    );
    expect(applyGmAction(day, { type: 'CAPTAIN_DESTROY_BADGE' }).error).toBeTruthy();

    const dawn = run(day, { type: 'LYNCH_PLAYER', playerId: 'h' });
    expect(dawn.pendingResolutions[0]?.type).toBe('HUNTER_SHOT');
    expect(applyGmAction(dawn, { type: 'CAPTAIN_DESTROY_BADGE' }).error).toBeTruthy();
  });
});

describe('idiotSparedRevote', () => {
  it('defaults to false and ends the day when the Village Idiot is spared', () => {
    const day = makeRoom(
      [seat('w1', 'werewolf'), seat('i', 'village_idiot'), seat('v1', 'villager'), seat('v2', 'villager')],
      { phase: 'DAY_DEBATE', round: 1 }
    );
    const after = run(day, { type: 'LYNCH_PLAYER', playerId: 'i' });
    expect(after.phase).toBe('NIGHT');
    expect(after.round).toBe(2);
    expect(after.players.find((p) => p.id === 'i')!.alive).toBe(true);
    expect(after.players.find((p) => p.id === 'i')!.revealed).toBe(true);
  });

  it('when true, stays in DAY_DEBATE for another vote and still kills the Idiot if lynched again', () => {
    const day = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('i', 'village_idiot', { name: 'Ivo' }),
        seat('j', 'stuttering_judge'),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { idiotSparedRevote: true } }
    );
    day.timer.running = true;

    // Even if the Judge signalled, sparing the Idiot gives its own revote without consuming judgeArmed.
    const armed = run(day, { type: 'JUDGE_SIGNAL' });
    const spared = run(armed, { type: 'LYNCH_PLAYER', playerId: 'i' });
    expect(spared.phase).toBe('DAY_DEBATE');
    expect(spared.round).toBe(1);
    expect(spared.timer.running).toBe(false);
    expect(spared.judgeArmed).toBe(true);
    expect(spared.players.find((p) => p.id === 'i')!.alive).toBe(true);
    expect(spared.players.find((p) => p.id === 'i')!.revealed).toBe(true);
    expect(spared.chronicle.at(-1)?.text).toBe('The village votes again today.');

    // On the revote, lynching the revealed Idiot a second time eliminates them.
    const secondLynch = run(spared, { type: 'LYNCH_PLAYER', playerId: 'i' });
    expect(secondLynch.players.find((p) => p.id === 'i')!.alive).toBe(false);
    // Judge was armed, so Judge's second vote now follows.
    expect(secondLynch.phase).toBe('DAY_DEBATE');
    expect(secondLynch.judgeUsed).toBe(true);

    const endDay = run(secondLynch, { type: 'LYNCH_PLAYER', playerId: 'v1' });
    expect(endDay.phase).toBe('NIGHT');
    expect(endDay.round).toBe(2);
  });
});

describe('scapegoatPicksVoters', () => {
  it('defaults to false and goes straight to night after SCAPEGOAT_TIE', () => {
    const day = makeRoom(
      [seat('w1', 'werewolf'), seat('g', 'scapegoat'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')],
      { phase: 'DAY_DEBATE', round: 1 }
    );
    const after = run(day, { type: 'SCAPEGOAT_TIE' });
    expect(after.phase).toBe('NIGHT');
    expect(after.round).toBe(2);
    expect(after.pendingResolutions).toEqual([]);
    expect(after.scapegoatVoters).toBeUndefined();
    expect(projectStateFor(after, 'v1').scapegoatVoters).toBeNull();
    expect(applyGmAction(after, { type: 'SCAPEGOAT_SET_VOTERS', voterIds: ['v1'] }).error).toBeTruthy();
  });

  it('when true, queues SCAPEGOAT_VOTERS, restricts next day voting and projection, and clears after that day', () => {
    const day1 = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('g', 'scapegoat', { name: 'Gabe' }),
        seat('c', 'villager', { isCaptain: true }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
        seat('v3', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 1, captainSettled: true, tableRules: { scapegoatPicksVoters: true } }
    );

    const pending = run(day1, { type: 'SCAPEGOAT_TIE' });
    expect(pending.phase).toBe('DAWN_RESOLVE');
    expect(pending.chainOrigin).toBe('DAY');
    expect(pending.pendingResolutions).toEqual([{ type: 'SCAPEGOAT_VOTERS', playerId: 'g' }]);

    // RESOLVE_CHAIN cannot resolve SCAPEGOAT_VOTERS, and dead/host targets are rejected.
    expect(applyGmAction(pending, { type: 'RESOLVE_CHAIN', targetId: 'v1' }).error).toBeTruthy();
    expect(applyGmAction(pending, { type: 'SCAPEGOAT_SET_VOTERS', voterIds: ['g'] }).error).toBeTruthy();
    expect(applyGmAction(pending, { type: 'SCAPEGOAT_SET_VOTERS', voterIds: ['gm'] }).error).toBeTruthy();

    // Scapegoat allows only v1 and v2 to vote tomorrow (barring Captain c, v3, and w1).
    const night2 = run(pending, { type: 'SCAPEGOAT_SET_VOTERS', voterIds: ['v1', 'v2', 'v1'] });
    expect(night2.phase).toBe('NIGHT');
    expect(night2.round).toBe(2);
    expect(night2.scapegoatVoters).toEqual(['v1', 'v2']);
    expect(night2.scapegoatVotersRound).toBe(2);
    expect(night2.chronicle.at(-1)?.text).toBe('Gabe the Scapegoat allowed only v1, v2 to vote tomorrow.');

    // Night 2 kills v3; Dawn opens Day 2 with scapegoatVoters active.
    const day2 = run(night2, { type: 'WOLF_TARGET', playerId: 'v3' }, { type: 'NEXT_NIGHT_STEP' });
    expect(day2.phase).toBe('DAY_DEBATE');
    expect(day2.round).toBe(2);
    expect(projectStateFor(day2, 'gm').scapegoatVoters).toEqual(['v1', 'v2']);
    expect(projectStateFor(day2, 'v1').scapegoatVoters).toEqual(['v1', 'v2']);
    expect(projectStateFor(day2, 'c').scapegoatVoters).toEqual(['v1', 'v2']);

    // VoteCounter only counts v1 and v2, and Captain c cannot cast the Captain vote today.
    const voteState = computeVoteState({
      players: living(day2),
      votes: { w1: 2 },
      captainPick: 'v1',
      scapegoatVoters: projectStateFor(day2, 'gm').scapegoatVoters,
      tieVote: tableRule(day2, 'tieVote'),
      captainVoteWeight: tableRule(day2, 'captainVoteWeight'),
    });
    expect(voteState.votingCaptain).toBeNull();
    expect(voteState.handsAvailable).toBe(2);
    expect(voteState.tallies.v1).toBe(0); // Captain c's pick is ignored because c is barred
    expect(voteState.tallies.w1).toBe(2);

    // Once Day 2's vote ends, Night 3 clears the restriction.
    const night3 = run(day2, { type: 'LYNCH_PLAYER', playerId: 'v2' });
    expect(night3.phase).toBe('NIGHT');
    expect(night3.round).toBe(3);
    expect(night3.scapegoatVoters).toBeNull();
    expect(projectStateFor(night3, 'gm').scapegoatVoters).toBeNull();
    expect(projectStateFor(night3, 'v1').scapegoatVoters).toBeNull();
  });

  it('allows barring everyone (empty voter list) and skips voter choice if the game ends immediately', () => {
    const day = makeRoom(
      [seat('w1', 'werewolf'), seat('g', 'scapegoat', { name: 'Gabe' }), seat('v1', 'villager'), seat('v2', 'villager')],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { scapegoatPicksVoters: true } }
    );
    const pending = run(day, { type: 'SCAPEGOAT_TIE' });
    const night2 = run(pending, { type: 'SCAPEGOAT_SET_VOTERS', voterIds: [] });
    expect(night2.scapegoatVoters).toEqual([]);
    expect(night2.chronicle.at(-1)?.text).toBe('Gabe the Scapegoat barred everyone from voting tomorrow.');

    const day2 = run(night2, { type: 'WOLF_TARGET', playerId: 'v2' }, { type: 'NEXT_NIGHT_STEP' });
    const voteState = computeVoteState({
      players: living(day2),
      votes: {},
      captainPick: null,
      scapegoatVoters: projectStateFor(day2, 'gm').scapegoatVoters,
      tieVote: tableRule(day2, 'tieVote'),
      captainVoteWeight: tableRule(day2, 'captainVoteWeight'),
    });
    expect(voteState.handsAvailable).toBe(0);
    expect(voteState.votingCaptain).toBeNull();

    // If the Scapegoat was the last villager, the game ends immediately without SCAPEGOAT_VOTERS.
    const lastVillager = makeRoom([seat('w1', 'werewolf'), seat('g', 'scapegoat')], {
      phase: 'DAY_DEBATE',
      round: 2,
      tableRules: { scapegoatPicksVoters: true },
    });
    const over = run(lastVillager, { type: 'SCAPEGOAT_TIE' });
    expect(over.phase).toBe('GAME_OVER');
    expect(over.winner?.team).toBe('WEREWOLF');
    expect(over.pendingResolutions).toEqual([]);
  });

  it('resolves CAPTAIN_SUCCESSION before SCAPEGOAT_VOTERS when the Scapegoat is Captain', () => {
    const day = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('g', 'scapegoat', { isCaptain: true }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 1, tableRules: { scapegoatPicksVoters: true, captainMayDestroyBadge: true } }
    );

    const pending = run(day, { type: 'SCAPEGOAT_TIE' });
    expect(pending.pendingResolutions.map((r) => r.type)).toEqual(['CAPTAIN_SUCCESSION', 'SCAPEGOAT_VOTERS']);

    const afterBadge = run(pending, { type: 'CAPTAIN_DESTROY_BADGE' });
    expect(afterBadge.phase).toBe('DAWN_RESOLVE');
    expect(afterBadge.pendingResolutions).toEqual([{ type: 'SCAPEGOAT_VOTERS', playerId: 'g' }]);

    const afterVoters = run(afterBadge, { type: 'SCAPEGOAT_SET_VOTERS', voterIds: ['v1'] });
    expect(afterVoters.phase).toBe('NIGHT');
    expect(afterVoters.round).toBe(2);
    expect(afterVoters.scapegoatVoters).toEqual(['v1']);
  });
});
