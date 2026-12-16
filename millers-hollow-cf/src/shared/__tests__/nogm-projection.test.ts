import { describe, expect, it } from 'vitest';
import { applyPlayerAction, autoAfterChange, autoTick } from '../autopilot';
import { applyGmAction, createInitialRoomState } from '../engine';
import { projectStateFor } from '../projection';
import type { Player, RoleId, RoomState } from '../types';

const rngZero = () => 0;

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makePlayer(id: string, role: RoleId, alive = true, isHost = false): Player {
  return {
    id,
    name: id.toUpperCase(),
    role,
    alive,
    isCaptain: false,
    loverId: null,
    connected: true,
    isHost,
  };
}

function makeNoGmNight(opts: {
  players: Player[];
  nightQueue: RoomState['nightQueue'];
  nightStepIndex?: number;
  round?: number;
  tableRules?: RoomState['tableRules'];
}): RoomState {
  const base = createInitialRoomState('NOGM');
  base.hostId = opts.players[0]?.id ?? 'h';
  base.mode = 'NO_GM';
  base.phase = 'NIGHT';
  base.round = opts.round ?? 1;
  base.players = opts.players;
  base.nightQueue = opts.nightQueue;
  base.nightStepIndex = opts.nightStepIndex ?? 0;
  base.tableRules = opts.tableRules ?? {};

  const prev = structuredClone(base);
  prev.phase = 'DEAL';
  return autoAfterChange(prev, base, 1000, rngZero);
}

describe('NO_GM projection', () => {
  it('every NO_GM viewer gets the same table view', () => {
    const state = makeNoGmNight({
      players: [
        makePlayer('h', 'seer'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'witch'),
        makePlayer('p3', 'villager'),
      ],
      nightQueue: ['seer', 'werewolf', 'witch'],
    });

    const hostProj = projectStateFor(state, 'h', {
      seatRequests: [{ requestId: 'r1', name: 'New' }],
      recoveryCode: 'REC-123',
    });
    expect(hostProj.hostChores).toEqual({
      seatRequests: [{ requestId: 'r1', name: 'New' }],
      recoveryCode: 'REC-123',
    });

    for (const id of ['p1', 'p2', 'p3']) {
      const proj = projectStateFor(state, id);
      expect(proj.table).toEqual(hostProj.table);
      expect(proj.hostChores).toBeUndefined();
    }
  });

  it('the table view never names a role, a target, or who is done', () => {
    const state0 = makeNoGmNight({
      players: [
        makePlayer('h', 'seer'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'villager'),
        makePlayer('p3', 'villager'),
      ],
      nightQueue: ['seer', 'werewolf'],
    });

    const acted = applyPlayerAction(
      state0,
      'h',
      { type: 'NIGHT_ACT', seq: state0.auto!.seq, action: { type: 'SEER_INSPECT', playerId: 'p1' } },
      1200,
      rngZero
    ).nextState;
    const doneState = applyPlayerAction(
      acted,
      'h',
      { type: 'NIGHT_DONE', seq: acted.auto!.seq },
      1300,
      rngZero
    ).nextState;

    const table = projectStateFor(doneState, 'p2').table!;
    expect(table.step).toBe('seer');
    const { step: _step, ...rest } = table;
    const serializedRest = JSON.stringify(rest);
    expect(serializedRest).not.toContain('seer');
    expect(serializedRest).not.toContain('werewolf');
    expect(serializedRest).not.toContain('p1');
    expect(serializedRest).not.toContain('"h"');
    expect(serializedRest).not.toContain('done');
  });

  it('a player who is not called gets myTurn sleep, with nothing else', () => {
    const state = makeNoGmNight({
      players: [
        makePlayer('h', 'seer'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'villager'),
        makePlayer('p3', 'villager'),
      ],
      nightQueue: ['seer', 'werewolf'],
    });

    const villagerProj = projectStateFor(state, 'p2');
    expect(villagerProj.playerView?.myTurn).toEqual({ kind: 'sleep', seq: state.auto!.seq });
    const wolfProj = projectStateFor(state, 'p1');
    expect(wolfProj.playerView?.myTurn).toEqual({ kind: 'sleep', seq: state.auto!.seq });

    const seerProj = projectStateFor(state, 'h');
    expect(seerProj.playerView?.myTurn?.kind).toBe('act');
  });

  it('the Seer sees their result only after inspecting', () => {
    const state0 = makeNoGmNight({
      players: [
        makePlayer('h', 'seer'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'villager'),
        makePlayer('p3', 'villager'),
      ],
      nightQueue: ['seer', 'werewolf'],
    });

    const before = projectStateFor(state0, 'h').playerView?.myTurn;
    expect(before?.kind).toBe('act');
    if (before?.kind === 'act') {
      expect(before.view.seerResult).toBeUndefined();
      expect(before.view.targets.map((t) => t.id)).not.toContain('h');
    }

    const state1 = applyPlayerAction(
      state0,
      'h',
      { type: 'NIGHT_ACT', seq: state0.auto!.seq, action: { type: 'SEER_INSPECT', playerId: 'p1' } },
      1200,
      rngZero
    ).nextState;

    const after = projectStateFor(state1, 'h').playerView?.myTurn;
    if (after?.kind === 'act') {
      expect(after.view.seerResult).toEqual({ name: 'P1', role: 'werewolf', wolf: true });
    }

    const teamOnlyState = structuredClone(state1);
    teamOnlyState.tableRules = { seerSees: 'team' };
    const teamOnly = projectStateFor(teamOnlyState, 'h').playerView?.myTurn;
    if (teamOnly?.kind === 'act') {
      expect(teamOnly.view.seerResult).toEqual({ name: 'P1', role: null, wolf: true });
    }
  });

  it("wolves see each other's picks; nobody else sees them", () => {
    const state0 = makeNoGmNight({
      players: [
        makePlayer('h', 'werewolf'),
        makePlayer('p1', 'accursed_wolf_father'),
        makePlayer('p2', 'seer'),
        makePlayer('p3', 'villager'),
      ],
      nightQueue: ['werewolf'],
    });

    const state1 = applyPlayerAction(
      state0,
      'h',
      { type: 'PACK_PICK', seq: state0.auto!.seq, targetId: 'p2', caught: false },
      1200,
      rngZero
    ).nextState;

    const fatherTurn = projectStateFor(state1, 'p1').playerView?.myTurn;
    expect(fatherTurn?.kind).toBe('act');
    if (fatherTurn?.kind === 'act') {
      expect(fatherTurn.view.pack?.picks).toEqual([{ wolf: 'H', target: 'P2', caught: false }]);
      expect(fatherTurn.view.pack?.canInfect).toBe(true);
      expect(fatherTurn.view.pack?.canCatch).toBe(true);
    }

    const seerProj = projectStateFor(state1, 'p2');
    expect(seerProj.playerView?.myTurn).toEqual({ kind: 'sleep', seq: state1.auto!.seq });
    expect(JSON.stringify(seerProj)).not.toContain('packPicks');
  });

  it('ballots stay secret until the vote closes; then lastVote lists them by name', () => {
    const base = createInitialRoomState('VOTE');
    base.hostId = 'h';
    base.mode = 'NO_GM';
    base.phase = 'DAY_DEBATE';
    base.round = 1;
    base.captainSettled = false;
    base.players = [
      makePlayer('h', 'villager'),
      makePlayer('p1', 'werewolf'),
      makePlayer('p2', 'seer'),
      makePlayer('p3', 'villager'),
    ];
    const prev = structuredClone(base);
    prev.phase = 'DAWN_RESOLVE';
    let state = autoAfterChange(prev, base, 1000, rngZero);

    state = applyPlayerAction(
      state,
      'h',
      { type: 'BALLOT', seq: state.auto!.seq, targetId: 'p2' },
      1100,
      rngZero
    ).nextState;

    const midProj = projectStateFor(state, 'p1');
    expect(midProj.table?.vote).toEqual({
      kind: 'captain',
      cast: 1,
      needed: 4,
      candidateIds: ['h', 'p1', 'p2', 'p3'],
    });
    expect(midProj.table?.lastVote).toBeNull();
    expect(midProj.playerView?.myTurn).toMatchObject({ kind: 'ballot', mine: null, canVote: true });
    // Nobody else learns who H voted for until the count.
    const { deckConfig: _deck, ...midPayload } = midProj;
    expect(JSON.stringify(midPayload)).not.toContain('ballots');

    for (const pid of ['p1', 'p2', 'p3']) {
      state = applyPlayerAction(
        state,
        pid,
        { type: 'BALLOT', seq: state.auto!.seq, targetId: 'p2' },
        1200,
        rngZero
      ).nextState;
    }

    const closedProj = projectStateFor(state, 'p1');
    expect(closedProj.table?.vote).toBeNull();
    expect(closedProj.table?.lastVote).toEqual({
      kind: 'captain',
      ballots: [
        { voter: 'H', target: 'P2' },
        { voter: 'P1', target: 'P2' },
        { voter: 'P2', target: 'P2' },
        { voter: 'P3', target: 'P2' },
      ],
    });
  });

  it("never leaks a living player's role to another NO_GM viewer in any phase", () => {
    const rng = makeSeededRng(42);
    let state = createInitialRoomState('LEAK8');
    state.hostId = 'p1';
    state.players = [
      makePlayer('p1', 'villager', false, true),
      makePlayer('p2', 'villager'),
      makePlayer('p3', 'villager'),
      makePlayer('p4', 'villager'),
      makePlayer('p5', 'villager'),
      makePlayer('p6', 'villager'),
      makePlayer('p7', 'villager'),
      makePlayer('p8', 'villager'),
    ];
    state = applyGmAction(state, { type: 'SET_MODE', mode: 'NO_GM' }).nextState;
    state = applyGmAction(state, {
      type: 'CONFIGURE_DECK',
      deckConfig: {
        werewolf: 2,
        seer: true,
        witch: true,
        hunter: false,
        cupid: true,
        little_girl: false,
        defender: true,
        thief: false,
      },
    }).nextState;
    state = applyGmAction(state, { type: 'START_GAME' }, rng).nextState;

    function assertNoLeaks(s: RoomState) {
      const tables = s.players.map((v) => projectStateFor(s, v.id).table);
      for (const t of tables) {
        expect(t).toEqual(tables[0]);
      }

      for (const viewer of s.players) {
        const proj = projectStateFor(s, viewer.id);
        expect(proj.gmState).toBeUndefined();
        if (s.phase === 'GAME_OVER') continue;

        const { deckConfig: _deck, table, ...rest } = proj;
        const sanitized = { ...rest, table: table ? { ...table, step: null } : undefined };
        const serialized = JSON.stringify(sanitized);

        const allowed = new Set<RoleId>([viewer.role]);
        if (proj.playerView?.loverPartnerRole) {
          allowed.add(proj.playerView.loverPartnerRole);
        }
        if (proj.playerView?.myTurn?.kind === 'act') {
          if (proj.playerView.myTurn.view.seerResult?.role) {
            allowed.add(proj.playerView.myTurn.view.seerResult.role);
          }
          for (const sp of proj.playerView.myTurn.view.spares ?? []) {
            allowed.add(sp);
          }
        }
        for (const p of s.players) {
          if (p.revealed) allowed.add(p.role);
        }

        for (const other of s.players) {
          if (other.id === viewer.id || !other.alive || allowed.has(other.role)) continue;
          expect(serialized).not.toContain(`"${other.role}"`);
        }
      }
    }

    assertNoLeaks(state); // DEAL

    let prev = state;
    state = applyGmAction(state, { type: 'BEGIN_NIGHT' }).nextState;
    state = autoAfterChange(prev, state, 1000, rngZero);
    assertNoLeaks(state);

    let now = 2000;
    let nightsCompleted = 0;
    for (let guard = 0; guard < 80 && state.phase !== 'GAME_OVER' && nightsCompleted < 2; guard++) {
      if (state.phase === 'NIGHT') {
        const step = state.nightQueue[state.nightStepIndex];
        const seq = state.auto!.seq;
        for (const pid of state.auto!.called) {
          const turn = projectStateFor(state, pid).playerView?.myTurn;
          if (turn?.kind !== 'act') continue;
          const targets = turn.view.targets;
          if (step === 'werewolf') {
            const targetId = targets[0]?.id ?? null;
            state = applyPlayerAction(
              state,
              pid,
              { type: 'PACK_PICK', seq, targetId, caught: false },
              now,
              rngZero
            ).nextState;
          } else if (step === 'cupid' && targets.length >= 2) {
            state = applyPlayerAction(
              state,
              pid,
              { type: 'NIGHT_ACT', seq, action: { type: 'CUPID_TOGGLE', playerId: targets[0].id } },
              now,
              rngZero
            ).nextState;
            state = applyPlayerAction(
              state,
              pid,
              { type: 'NIGHT_ACT', seq, action: { type: 'CUPID_TOGGLE', playerId: targets[1].id } },
              now,
              rngZero
            ).nextState;
            state = applyPlayerAction(state, pid, { type: 'NIGHT_DONE', seq }, now, rngZero).nextState;
          } else if (step === 'seer' && targets.length >= 1) {
            state = applyPlayerAction(
              state,
              pid,
              { type: 'NIGHT_ACT', seq, action: { type: 'SEER_INSPECT', playerId: targets[0].id } },
              now,
              rngZero
            ).nextState;
            state = applyPlayerAction(state, pid, { type: 'NIGHT_DONE', seq }, now, rngZero).nextState;
          } else if (step === 'defender') {
            const target = targets.find((t) => t.id !== state.lastProtectedId);
            if (target) {
              state = applyPlayerAction(
                state,
                pid,
                { type: 'NIGHT_ACT', seq, action: { type: 'DEFENDER_PROTECT', playerId: target.id } },
                now,
                rngZero
              ).nextState;
            }
            state = applyPlayerAction(state, pid, { type: 'NIGHT_DONE', seq }, now, rngZero).nextState;
          } else {
            state = applyPlayerAction(state, pid, { type: 'NIGHT_DONE', seq }, now, rngZero).nextState;
          }
          assertNoLeaks(state);
        }
        now = (state.auto?.wakeAt ?? now) + 1;
        const wasNight = state.phase === 'NIGHT';
        state = autoTick(state, now, rngZero);
        if (wasNight && state.phase !== 'NIGHT') {
          nightsCompleted += 1;
        }
        assertNoLeaks(state);
      } else if (state.phase === 'DAWN_RESOLVE') {
        const res = state.pendingResolutions[0];
        if (!res) break;
        const turn = projectStateFor(state, res.playerId).playerView?.myTurn;
        if (turn?.kind === 'resolve' && turn.candidates[0]) {
          prev = state;
          state = applyPlayerAction(
            state,
            res.playerId,
            { type: 'RESOLVE', action: { type: 'RESOLVE_CHAIN', targetId: turn.candidates[0].id } },
            now,
            rngZero
          ).nextState;
          state = autoAfterChange(prev, state, now, rngZero);
        }
        assertNoLeaks(state);
      } else if (state.phase === 'DAY_DEBATE') {
        if (!state.auto?.vote) {
          now = (state.timer.endsAtMs ?? now) + 1;
          state = autoTick(state, now, rngZero);
          assertNoLeaks(state);
        } else {
          const seq = state.auto.seq;
          const voters = state.players.filter((p) => p.alive).map((p) => p.id);
          for (const vid of voters) {
            if (state.phase !== 'DAY_DEBATE' || !state.auto?.vote || state.auto.seq !== seq) break;
            const turn = projectStateFor(state, vid).playerView?.myTurn;
            if (turn?.kind === 'ballot' && turn.canVote && turn.candidates[0]) {
              state = applyPlayerAction(
                state,
                vid,
                { type: 'BALLOT', seq, targetId: turn.candidates[0].id },
                now,
                rngZero
              ).nextState;
              assertNoLeaks(state);
            }
          }
        }
      }
    }

    expect(nightsCompleted).toBeGreaterThanOrEqual(2);
  });

  it('the host never receives gmState after the lobby', () => {
    const state = makeNoGmNight({
      players: [
        makePlayer('h', 'villager'),
        makePlayer('p1', 'werewolf'),
        makePlayer('p2', 'seer'),
        makePlayer('p3', 'villager'),
      ],
      nightQueue: ['seer', 'werewolf'],
    });
    const hostProj = projectStateFor(state, 'h');
    expect(hostProj.isHostView).toBe(false);
    expect(hostProj.gmState).toBeUndefined();
    expect(hostProj.hostChores).toBeDefined();
  });

  it('GM mode projection is unchanged', () => {
    const state = createInitialRoomState('GM1');
    state.hostId = 'gm';
    state.phase = 'NIGHT';
    state.players = [
      makePlayer('gm', 'villager', false, true),
      makePlayer('p1', 'werewolf'),
      makePlayer('p2', 'seer'),
      makePlayer('p3', 'villager'),
    ];

    const gmProj = projectStateFor(state, 'gm');
    expect(gmProj.isHostView).toBe(true);
    expect(gmProj.gmState).toBeDefined();
    expect(gmProj.table).toBeUndefined();
    expect(gmProj.hostChores).toBeUndefined();

    const pProj = projectStateFor(state, 'p2');
    expect(pProj.table).toBeUndefined();
    expect(pProj.hostChores).toBeUndefined();
    expect(pProj.playerView?.myTurn).toBeUndefined();
    expect(pProj.playerView?.judgeArmed).toBeUndefined();
  });
});
