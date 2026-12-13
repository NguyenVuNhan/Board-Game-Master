import { describe, expect, it } from 'vitest';
import { createInitialRoomState } from '../engine';
import { projectStateFor } from '../projection';

describe('Anti-cheat state projection', () => {
  it('never leaks alive players roles, Witch potions, or pending night targets to a Villager', () => {
    const state = createInitialRoomState('ROOM1');
    state.hostId = 'gm';
    state.phase = 'NIGHT';
    state.round = 1;
    state.pendingNight.wolfTargetId = 'p3';
    state.players = [
      { id: 'gm', name: 'GM', role: 'villager', alive: false, isCaptain: false, loverId: null, connected: true, isHost: true },
      { id: 'p1', name: 'Alice', role: 'werewolf', alive: true, isCaptain: false, loverId: null, connected: true, isHost: false },
      { id: 'p2', name: 'Bob', role: 'seer', alive: true, isCaptain: false, loverId: null, connected: true, isHost: false },
      { id: 'p3', name: 'Cara', role: 'villager', alive: true, isCaptain: false, loverId: null, connected: true, isHost: false },
      { id: 'p4', name: 'Dan', role: 'witch', alive: false, isCaptain: false, loverId: null, connected: true, isHost: false },
    ];

    const projected = projectStateFor(state, 'p3');
    const serialized = JSON.stringify(projected);

    expect(projected.isHostView).toBe(false);
    expect(projected.gmState).toBeUndefined();
    expect(projected.playerView?.me?.role).toBe('villager');
    expect(projected.playerView?.fellowWolves).toEqual([]);
    // Alive players must have revealedRole === null
    expect(projected.playerView?.roster.find((p) => p.id === 'p1')?.revealedRole).toBeNull();
    expect(projected.playerView?.roster.find((p) => p.id === 'p2')?.revealedRole).toBeNull();
    // Dead player Dan's card stays face down too
    expect(projected.playerView?.roster.find((p) => p.id === 'p4')?.revealedRole).toBeNull();
    // Outside the public deck composition (deckConfig lists roles in play, not who holds them),
    // the payload must not mention the Seer at all.
    const { deckConfig: _publicDeck, ...privateParts } = projected;
    expect(JSON.stringify(privateParts)).not.toContain('seer');
    // Serialized payload must not contain pending night targets or potion state

    expect(serialized).not.toContain('wolfTargetId');
    expect(serialized).not.toContain('witchPotions');
  });

  it('reveals fellow Werewolves to a Werewolf player and Lover partner to Lovers', () => {
    const state = createInitialRoomState('ROOM2');
    state.hostId = 'gm';
    state.phase = 'NIGHT';
    state.players = [
      { id: 'gm', name: 'GM', role: 'villager', alive: false, isCaptain: false, loverId: null, connected: true, isHost: true },
      { id: 'p1', name: 'WolfA', role: 'werewolf', alive: true, isCaptain: false, loverId: 'p3', connected: true, isHost: false },
      { id: 'p2', name: 'WolfB', role: 'werewolf', alive: true, isCaptain: false, loverId: null, connected: true, isHost: false },
      { id: 'p3', name: 'VillA', role: 'villager', alive: true, isCaptain: false, loverId: 'p1', connected: true, isHost: false },
    ];

    const wolfView = projectStateFor(state, 'p1');
    expect(wolfView.playerView?.fellowWolves).toEqual(['WolfB']);
    expect(wolfView.playerView?.loverPartner).toBe('VillA');
  });
});
