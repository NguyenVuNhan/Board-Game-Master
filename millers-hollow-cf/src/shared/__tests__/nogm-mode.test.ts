import { describe, expect, it } from 'vitest';
import { applyGmAction, createInitialRoomState, roomMode } from '../engine';
import { projectStateFor } from '../projection';
import type { RoomState } from '../types';

function makeLobby(hostId = 'h'): RoomState {
  const state = createInitialRoomState('NOGM');
  state.hostId = hostId;
  state.deckConfig = {
    werewolf: 1,
    seer: true,
    witch: false,
    hunter: false,
    cupid: false,
    little_girl: false,
    defender: false,
    thief: false,
  };
  state.players = [
    { id: hostId, name: 'Host', role: 'villager', alive: false, isCaptain: false, loverId: null, connected: true, isHost: true },
    { id: 'p1', name: 'Alice', role: 'villager', alive: true, isCaptain: false, loverId: null, connected: true, isHost: false },
    { id: 'p2', name: 'Bob', role: 'villager', alive: true, isCaptain: false, loverId: null, connected: true, isHost: false },
    { id: 'p3', name: 'Cara', role: 'villager', alive: true, isCaptain: false, loverId: null, connected: true, isHost: false },
  ];
  return state;
}

const seededRng = () => 0.25;

describe('Room mode (GM / NO_GM)', () => {
  it('SET_MODE NO_GM turns the host seat into a player, and back to GM', () => {
    const lobby = makeLobby();
    const res1 = applyGmAction(lobby, { type: 'SET_MODE', mode: 'NO_GM' });
    expect(res1.error).toBeUndefined();
    expect(roomMode(res1.nextState)).toBe('NO_GM');
    expect(res1.nextState.players.find((p) => p.id === 'h')).toMatchObject({ isHost: false, alive: true });

    const res2 = applyGmAction(res1.nextState, { type: 'SET_MODE', mode: 'GM' });
    expect(res2.error).toBeUndefined();
    expect(roomMode(res2.nextState)).toBe('GM');
    expect(res2.nextState.players.find((p) => p.id === 'h')).toMatchObject({ isHost: true, alive: false });
  });

  it('refuses SET_MODE outside the lobby', () => {
    const state = makeLobby();
    state.phase = 'NIGHT';
    const res = applyGmAction(state, { type: 'SET_MODE', mode: 'NO_GM' });
    expect(res.error).toBe('The mode can only be changed in the Lobby.');
    expect(res.nextState).toBe(state);
  });

  it('START_GAME in NO_GM deals the host a card with 4 seats in total', () => {
    const noGmLobby4 = applyGmAction(makeLobby(), { type: 'SET_MODE', mode: 'NO_GM' }).nextState;
    const res = applyGmAction(noGmLobby4, { type: 'START_GAME' }, seededRng);
    expect(res.error).toBeUndefined();
    expect(res.nextState.phase).toBe('DEAL');
    expect(res.nextState.players).toHaveLength(4);
    expect(res.nextState.players.every((p) => p.alive)).toBe(true);
    expect(res.nextState.players.filter((p) => p.role === 'werewolf')).toHaveLength(1);
  });

  it('projects the NO_GM host as a GM view in the lobby only', () => {
    const noGmLobby4 = applyGmAction(makeLobby(), { type: 'SET_MODE', mode: 'NO_GM' }).nextState;
    const lobbyView = projectStateFor(noGmLobby4, 'h');
    expect(lobbyView.isHostView).toBe(true);
    expect(lobbyView.mode).toBe('NO_GM');

    const dealt = applyGmAction(noGmLobby4, { type: 'START_GAME' }, seededRng).nextState;
    const playerProjection = projectStateFor(dealt, 'h');
    expect(playerProjection.isHostView).toBe(false);
    expect(playerProjection.gmState).toBeUndefined();
    expect(playerProjection.playerView?.me?.id).toBe('h');
    expect(playerProjection.mode).toBe('NO_GM');
  });

  it('treats rooms without mode as GM', () => {
    expect(roomMode(createInitialRoomState('X'))).toBe('GM');
  });
});
