import { describe, expect, it } from 'vitest';
import { applyGmAction, createInitialRoomState } from '../engine';
import type { Player, RoleId, RoomState } from '../types';

function seat(id: string, role: RoleId, extra: Partial<Player> = {}): Player {
  return { id, name: id, role, alive: true, isCaptain: false, loverId: null, connected: true, isHost: false, ...extra };
}

function gameOverState(): RoomState {
  const s = createInitialRoomState('MH-RST');
  s.mode = 'GM';
  s.hostId = 'gm';
  s.deckConfig = { ...s.deckConfig, werewolf: 2, seer: true, witch: true };
  s.players = [
    seat('gm', 'villager', { isHost: true, alive: false }),
    seat('p1', 'werewolf', { alive: false, revealed: true }),
    seat('p2', 'seer', { isCaptain: true, loverId: 'p3' }),
    seat('p3', 'witch', { loverId: 'p2', charmed: true }),
    seat('p4', 'villager', { wolfSide: true }),
  ];
  s.phase = 'GAME_OVER';
  s.round = 3;
  s.winner = { team: 'VILLAGER', title: 'The Village wins', reason: 'All wolves eliminated.' };
  s.timer = { ...s.timer, baseSeconds: 180, remainingSeconds: 42, running: true, endsAtMs: Date.now() + 42_000 };
  return s;
}

describe('RESET_TO_LOBBY', () => {
  it('returns to LOBBY, stops timer, resets roles, keeps GM host and deck config', () => {
    const prev = gameOverState();
    const { nextState, error } = applyGmAction(prev, { type: 'RESET_TO_LOBBY' });

    expect(error).toBeUndefined();
    expect(nextState.phase).toBe('LOBBY');
    expect(nextState.round).toBe(0);
    expect(nextState.winner).toBeNull();
    expect(nextState.timer.running).toBe(false);
    expect(nextState.timer.endsAtMs).toBeNull();
    expect(nextState.timer.remainingSeconds).toBe(nextState.timer.baseSeconds);
    expect(nextState.deckConfig).toEqual(prev.deckConfig);

    const gm = nextState.players.find((p) => p.id === 'gm');
    expect(gm?.isHost).toBe(true);
    expect(gm?.alive).toBe(false);

    for (const p of nextState.players.filter((x) => !x.isHost)) {
      expect(p.role).toBe('villager');
      expect(p.alive).toBe(true);
      expect(p.isCaptain).toBe(false);
      expect(p.loverId).toBeNull();
      expect(p.revealed).toBe(false);
      expect(p.wolfSide).toBe(false);
      expect(p.charmed).toBe(false);
    }
  });
});
