import { describe, expect, it } from 'vitest';
import { applyGmAction, createInitialRoomState } from '../engine';
import { projectStateFor } from '../projection';
import type { Player, RoleId, RoomState } from '../types';

function seat(id: string, role: RoleId, extra: Partial<Player> = {}): Player {
  return { id, name: id, role, alive: true, isCaptain: false, loverId: null, connected: true, isHost: false, ...extra };
}

function table(): RoomState {
  const s = createInitialRoomState('MH-RULES');
  s.hostId = 'gm';
  s.players = [
    seat('gm', 'villager', { isHost: true, alive: false }),
    seat('w1', 'werewolf'),
    seat('w2', 'werewolf'),
    seat('se', 'seer'),
    seat('v1', 'villager'),
    seat('v2', 'villager'),
  ];
  return s;
}

describe('the deal', () => {
  it('waits in DEAL until the GM begins the night', () => {
    const s0 = table();
    s0.deckConfig = { werewolf: 2, seer: true, witch: false, hunter: false, cupid: false, little_girl: false, thief: false };
    const dealt = applyGmAction(s0, { type: 'START_GAME' }).nextState;
    expect(dealt.phase).toBe('DEAL');
    expect(projectStateFor(dealt, 'v1').peekedIds).toEqual([]);
    const night = applyGmAction(dealt, { type: 'BEGIN_NIGHT' }).nextState;
    expect(night.phase).toBe('NIGHT');
    expect(applyGmAction(night, { type: 'BEGIN_NIGHT' }).error).toBeTruthy();
  });
});

describe('night targets', () => {
  it('the Seer cannot inspect themselves and wolves cannot hunt a wolf', () => {
    const s = table();
    s.phase = 'NIGHT';
    expect(applyGmAction(s, { type: 'SEER_INSPECT', playerId: 'se' }).error).toBeTruthy();
    expect(applyGmAction(s, { type: 'WOLF_TARGET', playerId: 'w2' }).error).toBeTruthy();
    expect(applyGmAction(s, { type: 'WOLF_TARGET', playerId: 'v1' }).error).toBeUndefined();
  });
});

describe('captain election', () => {
  it('is settled by electing or by skipping', () => {
    const s = table();
    s.phase = 'DAY_DEBATE';
    s.round = 1;
    expect(projectStateFor(s, 'gm').captainSettled).toBe(false);
    expect(applyGmAction(s, { type: 'TOGGLE_CAPTAIN', playerId: 'v1' }).nextState.captainSettled).toBe(true);
    expect(applyGmAction(s, { type: 'SKIP_CAPTAIN' }).nextState.captainSettled).toBe(true);
  });
});

describe('game over', () => {
  it('reveals lovers to players only once the game is over', () => {
    const s = table();
    s.players[4].loverId = 'v2';
    s.players[5].loverId = 'v1';
    s.phase = 'DAY_DEBATE';
    expect(projectStateFor(s, 'w1').playerView!.roster.some((p) => p.revealedLover)).toBe(false);
    s.phase = 'GAME_OVER';
    expect(projectStateFor(s, 'w1').playerView!.roster.filter((p) => p.revealedLover)).toHaveLength(2);
  });
});
