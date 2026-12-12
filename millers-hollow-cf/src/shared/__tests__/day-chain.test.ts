import { describe, expect, it } from 'vitest';
import { applyGmAction, createInitialRoomState } from '../engine';
import { projectStateFor } from '../projection';
import type { Player, RoleId, RoomState } from '../types';

function seat(id: string, role: RoleId, extra: Partial<Player> = {}): Player {
  return { id, name: id, role, alive: true, isCaptain: false, loverId: null, connected: true, isHost: false, ...extra };
}

function dayOne(): RoomState {
  const s = createInitialRoomState('MH-TEST');
  s.hostId = 'gm';
  s.players = [
    seat('gm', 'villager', { isHost: true, alive: false }),
    seat('w1', 'werewolf'),
    seat('w2', 'werewolf'),
    seat('h', 'hunter'),
    seat('v1', 'villager'),
    seat('v2', 'villager'),
    seat('v3', 'villager'),
  ];
  s.phase = 'DAY_DEBATE';
  s.round = 1;
  s.dawnSummary = ['v9 (Simple Villager) — devoured by Werewolves'];
  return s;
}

const run = (s: RoomState, action: Parameters<typeof applyGmAction>[1]) => {
  const r = applyGmAction(s, action);
  if (r.error) throw new Error(r.error);
  return r.nextState;
};

describe('chains started by the day vote', () => {
  it('a voted-out Hunter shoots, then the game moves to the next night', () => {
    let s = run(dayOne(), { type: 'LYNCH_PLAYER', playerId: 'h' });
    expect(s.phase).toBe('DAWN_RESOLVE');
    expect(projectStateFor(s, 'v1').chainOrigin).toBe('DAY');

    s = run(s, { type: 'RESOLVE_CHAIN', targetId: 'v1' });
    expect(s.phase).toBe('NIGHT');
    expect(s.round).toBe(2);
    expect(s.chainOrigin).toBeUndefined();
    expect(s.players.find((p) => p.id === 'v1')!.alive).toBe(false);
  });

  it('the day shot is not reported as a night death', () => {
    let s = run(dayOne(), { type: 'LYNCH_PLAYER', playerId: 'h' });
    s = run(s, { type: 'RESOLVE_CHAIN', targetId: 'v1' });
    expect(s.dawnSummary.join(' ')).not.toContain('shot by the Hunter');
  });

  it('a voted-out Captain hands over the badge, then night falls', () => {
    const start = dayOne();
    start.players.find((p) => p.id === 'v2')!.isCaptain = true;
    let s = run(start, { type: 'LYNCH_PLAYER', playerId: 'v2' });
    expect(s.phase).toBe('DAWN_RESOLVE');
    s = run(s, { type: 'RESOLVE_CHAIN', targetId: 'v3' });
    expect(s.phase).toBe('NIGHT');
    expect(s.players.find((p) => p.id === 'v3')!.isCaptain).toBe(true);
  });

  it('a night Hunter death still returns to the day debate', () => {
    const s0 = dayOne();
    s0.phase = 'NIGHT';
    s0.nightQueue = ['werewolf'];
    s0.nightStepIndex = 0;
    s0.dawnSummary = [];
    s0.pendingNight.wolfTargetId = 'h';
    let s = run(s0, { type: 'NEXT_NIGHT_STEP' });
    expect(s.phase).toBe('DAWN_RESOLVE');
    expect(s.chainOrigin).toBe('NIGHT');
    s = run(s, { type: 'RESOLVE_CHAIN', targetId: 'v1' });
    expect(s.phase).toBe('DAY_DEBATE');
    expect(s.round).toBe(1);
    expect(s.dawnSummary.join(' ')).toContain('shot by the Hunter');
  });

  it('refuses to vote out a dead player or the GM', () => {
    const s = dayOne();
    s.players.find((p) => p.id === 'v1')!.alive = false;
    expect(applyGmAction(s, { type: 'LYNCH_PLAYER', playerId: 'v1' }).error).toBeTruthy();
    expect(applyGmAction(s, { type: 'LYNCH_PLAYER', playerId: 'gm' }).error).toBeTruthy();
  });
});
