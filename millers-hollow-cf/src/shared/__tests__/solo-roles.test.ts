import { describe, expect, it } from 'vitest';
import { applyGmAction, buildNightQueue, createInitialRoomState } from '../engine';
import { projectStateFor } from '../projection';
import type { GmAction, NightStep, Player, RoleId, RoomState } from '../types';

function seat(id: string, role: RoleId, extra: Partial<Player> = {}): Player {
  return { id, name: id, role, alive: true, isCaptain: false, loverId: null, connected: true, isHost: false, ...extra };
}

function room(players: Player[], phase: RoomState['phase'], queue: NightStep[] = [], round = 2): RoomState {
  const s = createInitialRoomState('MH-SOL');
  s.hostId = 'gm';
  s.players = [seat('gm', 'villager', { isHost: true, alive: false }), ...players];
  s.phase = phase;
  s.round = round;
  s.nightQueue = queue;
  s.nightStepIndex = 0;
  return s;
}

const run = (s: RoomState, ...actions: GmAction[]) =>
  actions.reduce((acc, a) => {
    const r = applyGmAction(acc, a);
    if (r.error) throw new Error(r.error);
    return r.nextState;
  }, s);
const next: GmAction = { type: 'NEXT_NIGHT_STEP' };

describe('Raven', () => {
  it("marks a player, announced to everyone at dawn, cleared at nightfall", () => {
    const s0 = room([seat('w1', 'werewolf'), seat('r', 'raven'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')], 'NIGHT', [
      'werewolf',
      'raven',
    ]);
    const s = run(s0, { type: 'WOLF_TARGET', playerId: 'v1' }, next, { type: 'RAVEN_MARK', playerId: 'v2' }, next);
    expect(s.ravenMarkId).toBe('v2');
    expect(projectStateFor(s, 'v3').ravenMark).toBe('v2');
    const later = run(s, { type: 'SKIP_CAPTAIN' }, { type: 'SKIP_VOTE_TO_NIGHT' });
    expect(later.ravenMarkId).toBeNull();
  });
});

describe('Stuttering Judge', () => {
  const day = () =>
    room([seat('w1', 'werewolf'), seat('j', 'stuttering_judge'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager'), seat('v4', 'villager')], 'DAY_DEBATE');

  it('a signal keeps the village voting the same day, once per game', () => {
    let s = run(day(), { type: 'JUDGE_SIGNAL' }, { type: 'LYNCH_PLAYER', playerId: 'v1' });
    expect(s.phase).toBe('DAY_DEBATE');
    expect(s.judgeUsed).toBe(true);
    expect(applyGmAction(s, { type: 'JUDGE_SIGNAL' }).error).toBeTruthy();
    s = run(s, { type: 'LYNCH_PLAYER', playerId: 'v2' });
    expect(s.phase).toBe('NIGHT');
  });

  it('agrees the sign on Night 1 only', () => {
    expect(buildNightQueue(day().players, 1)).toEqual(['stuttering_judge', 'werewolf']);
    expect(buildNightQueue(day().players, 2)).toEqual(['werewolf']);
  });
});

describe('Angel', () => {
  it('wins alone if voted out in the first round', () => {
    const s0 = room([seat('w1', 'werewolf'), seat('a', 'angel'), seat('v1', 'villager'), seat('v2', 'villager')], 'DAY_DEBATE', [], 1);
    const s = run(s0, { type: 'LYNCH_PLAYER', playerId: 'a' });
    expect(s.phase).toBe('GAME_OVER');
    expect(s.winner?.team).toBe('ANGEL');
  });

  it('is just a villager after the first round', () => {
    const s0 = room([seat('w1', 'werewolf'), seat('a', 'angel'), seat('v1', 'villager'), seat('v2', 'villager')], 'DAY_DEBATE', [], 2);
    const s = run(s0, { type: 'LYNCH_PLAYER', playerId: 'a' });
    expect(s.winner).toBeNull();
  });
});

describe('Piper', () => {
  const night = () =>
    room([seat('p', 'piper'), seat('w1', 'werewolf'), seat('v1', 'villager'), seat('v2', 'villager')], 'NIGHT', ['werewolf', 'piper', 'charmed']);

  it('the charmed wake right after the Piper', () => {
    expect(buildNightQueue(night().players, 2)).toEqual(['werewolf', 'piper', 'charmed']);
  });

  it('charms two a night, and the charmed see each other', () => {
    const s = run(night(), next, { type: 'PIPER_TOGGLE', playerId: 'w1' }, { type: 'PIPER_TOGGLE', playerId: 'v1' }, next);
    expect(applyGmAction(run(night(), next, { type: 'PIPER_TOGGLE', playerId: 'w1' }, { type: 'PIPER_TOGGLE', playerId: 'v1' }), {
      type: 'PIPER_TOGGLE',
      playerId: 'v2',
    }).error).toMatch(/two/);
    expect(projectStateFor(s, 'w1').playerView!.charmedNames).toEqual(['v1']);
    expect(projectStateFor(s, 'v2').playerView!.charmedNames).toEqual([]);
  });

  it('wins once every other living player is charmed', () => {
    const s0 = night();
    s0.players.find((p) => p.id === 'v2')!.charmed = true;
    const s = run(s0, { type: 'WOLF_TARGET', playerId: 'v2' }, next, { type: 'PIPER_TOGGLE', playerId: 'w1' }, {
      type: 'PIPER_TOGGLE',
      playerId: 'v1',
    }, next, next);
    expect(s.winner?.team).toBe('PIPER');
  });
});
