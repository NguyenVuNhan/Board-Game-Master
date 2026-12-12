import { describe, expect, it } from 'vitest';
import { applyGmAction, createInitialRoomState } from '../engine';
import type { Player, RoomState } from '../types';

function makeRoomWithPlayers(names: string[]): RoomState {
  const state = createInitialRoomState('TEST');
  state.hostId = 'gm';
  const gm: Player = {
    id: 'gm',
    name: 'Host GM',
    role: 'villager',
    alive: false,
    isCaptain: false,
    loverId: null,
    connected: true,
    isHost: true,
  };
  const players: Player[] = names.map((name, i) => ({
    id: `p${i + 1}`,
    name,
    role: 'villager',
    alive: true,
    isCaptain: false,
    loverId: null,
    connected: true,
    isHost: false,
  }));
  state.players = [gm, ...players];
  return state;
}

describe('Werewolf pure engine', () => {
  it('deals roles with Thief +2 spare cards and builds Night 1 queue', () => {
    const room = makeRoomWithPlayers(['A', 'B', 'C', 'D', 'E', 'F']);
    room.deckConfig = {
      werewolf: 2,
      seer: true,
      witch: true,
      hunter: false,
      cupid: true,
      little_girl: false,
      thief: true,
    };
    const { nextState, error } = applyGmAction(room, { type: 'START_GAME' }, () => 0.5);
    expect(error).toBeUndefined();
    expect(nextState.phase).toBe('DEAL') // cards out; everyone peeks before Night 1;
    expect(nextState.round).toBe(1);
    expect(nextState.spareCards).toHaveLength(2);
    expect(nextState.nightQueue[0]).toBe('thief');
  });

  it('allows Witch to heal Werewolf target and poison another on the same night', () => {
    const room = makeRoomWithPlayers(['Wolf1', 'Witch1', 'Vill1', 'Vill2', 'Vill3']);
    room.phase = 'NIGHT';
    room.round = 1;
    room.nightQueue = ['werewolf', 'witch'];
    room.nightStepIndex = 0;
    room.players[1].role = 'werewolf';
    room.players[2].role = 'witch';
    room.players[3].role = 'villager';
    room.players[4].role = 'villager';
    room.players[5].role = 'villager';

    // Werewolves target Vill1 (p3)
    let res = applyGmAction(room, { type: 'WOLF_TARGET', playerId: 'p3' });
    res = applyGmAction(res.nextState, { type: 'NEXT_NIGHT_STEP' }); // Move to witch
    res = applyGmAction(res.nextState, { type: 'WITCH_TOGGLE_HEAL' }); // Save p3
    res = applyGmAction(res.nextState, { type: 'WITCH_SET_POISON', playerId: 'p4' }); // Poison p4
    res = applyGmAction(res.nextState, { type: 'NEXT_NIGHT_STEP' }); // Resolve dawn

    const p3 = res.nextState.players.find((p) => p.id === 'p3')!;
    const p4 = res.nextState.players.find((p) => p.id === 'p4')!;
    expect(p3.alive).toBe(true);
    expect(p4.alive).toBe(false);
    expect(res.nextState.witchPotions.healUsed).toBe(true);
    expect(res.nextState.witchPotions.poisonUsed).toBe(true);
    expect(res.nextState.phase).toBe('DAY_DEBATE');
  });

  it('cascades Lover heartbreak into Hunter final shot and Captain succession', () => {
    const room = makeRoomWithPlayers(['Wolf', 'LoverA', 'HunterLoverB', 'Vill1', 'Vill2']);
    room.phase = 'DAY_DEBATE';
    room.round = 1;
    room.players[1].role = 'werewolf';
    room.players[2].role = 'villager';
    room.players[2].loverId = 'p3';
    room.players[3].role = 'hunter';
    room.players[3].loverId = 'p2';
    room.players[3].isCaptain = true;

    // Lynch LoverA (p2) -> LoverB (p3, Hunter + Captain) dies of heartbreak!
    let res = applyGmAction(room, { type: 'LYNCH_PLAYER', playerId: 'p2' });
    expect(res.nextState.phase).toBe('DAWN_RESOLVE');
    expect(res.nextState.players.find((p) => p.id === 'p3')!.alive).toBe(false);
    expect(res.nextState.pendingResolutions.map((r) => r.type)).toEqual([
      'HUNTER_SHOT',
      'CAPTAIN_SUCCESSION',
    ]);

    // Hunter shoots Wolf (p1) -> Village wins after Captain succession!
    res = applyGmAction(res.nextState, { type: 'RESOLVE_CHAIN', targetId: 'p1' });
    res = applyGmAction(res.nextState, { type: 'RESOLVE_CHAIN', targetId: 'p4' });
    expect(res.nextState.phase).toBe('GAME_OVER');
    expect(res.nextState.winner?.team).toBe('VILLAGER');
  });

  it('awards victory to Mixed Lovers when only the linked pair survive', () => {
    const room = makeRoomWithPlayers(['WolfLover', 'VillLover', 'LastVill']);
    room.phase = 'DAY_DEBATE';
    room.round = 3;
    room.players[1].role = 'werewolf';
    room.players[1].loverId = 'p2';
    room.players[2].role = 'villager';
    room.players[2].loverId = 'p1';
    room.players[3].role = 'villager';

    const res = applyGmAction(room, { type: 'LYNCH_PLAYER', playerId: 'p3' });
    expect(res.nextState.phase).toBe('GAME_OVER');
    expect(res.nextState.winner?.team).toBe('LOVERS');
  });
});
