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

describe('restart', () => {
  it('re-deals every role mid-game and starts over from the deal', () => {
    const s0 = table();
    s0.deckConfig = { werewolf: 2, seer: true, witch: false, hunter: false, cupid: false, little_girl: false, thief: false };
    // A deterministic deal, then a game in progress.
    let rolls = 0;
    const rngA = () => [0.1, 0.7, 0.3, 0.9, 0.5][rolls++ % 5];
    const dealt = applyGmAction(s0, { type: 'START_GAME' }, rngA).nextState;
    const midGame = structuredClone(dealt);
    midGame.phase = 'DAY_DEBATE';
    midGame.round = 3;
    midGame.players[1].alive = false;
    midGame.witchPotions = { healUsed: true, poisonUsed: true };
    midGame.timer.running = true;
    midGame.timer.endsAtMs = Date.now() + 60_000;
    midGame.lastProtectedId = 'v1';
    midGame.chronicle.push({ round: 3, phase: 'DAY', text: 'Something happened.' });

    rolls = 0;
    const rngB = () => [0.9, 0.1, 0.8, 0.2, 0.6][rolls++ % 5];
    const restarted = applyGmAction(midGame, { type: 'START_GAME' }, rngB).nextState;
    expect(restarted.phase).toBe('DEAL');
    expect(restarted.round).toBe(1);
    expect(restarted.players.filter((p) => !p.isHost).every((p) => p.alive)).toBe(true);
    expect(restarted.witchPotions).toEqual({ healUsed: false, poisonUsed: false });
    expect(restarted.timer.running).toBe(false);
    expect(restarted.lastProtectedId).toBeUndefined();
    expect(restarted.chronicle).toHaveLength(1);
    // Same deck, same seats, new roles.
    const roles = (s: RoomState) => s.players.filter((p) => !p.isHost).map((p) => p.role);
    expect([...roles(restarted)].sort()).toEqual([...roles(dealt)].sort());
    expect(roles(restarted)).not.toEqual(roles(dealt));
  });
});

describe('calling the game at parity', () => {
  it('is refused while the village still outnumbers the pack', () => {
    const s = table();
    s.phase = 'DAY_DEBATE';
    expect(applyGmAction(s, { type: 'DECLARE_WOLF_WIN' }).error).toBeTruthy();
  });

  it('ends the game for the Werewolves once they match the villagers', () => {
    const s = table();
    s.phase = 'DAY_DEBATE';
    s.round = 3;
    s.timer.running = true;
    // 2 wolves vs 2 others alive.
    s.players.find((p) => p.id === 'v1')!.alive = false;
    s.players.find((p) => p.id === 'v2')!.alive = false;
    const r = applyGmAction(s, { type: 'DECLARE_WOLF_WIN' });
    expect(r.error).toBeUndefined();
    expect(r.nextState.phase).toBe('GAME_OVER');
    expect(r.nextState.winner?.team).toBe('WEREWOLF');
    expect(r.nextState.timer.running).toBe(false);
    expect(r.nextState.chronicle.at(-1)?.text).toMatch(/called the game/);
  });

  it('is refused outside a game', () => {
    const s = table();
    s.players.find((p) => p.id === 'v1')!.alive = false;
    s.players.find((p) => p.id === 'v2')!.alive = false;
    s.phase = 'LOBBY';
    expect(applyGmAction(s, { type: 'DECLARE_WOLF_WIN' }).error).toBeTruthy();
  });
});
