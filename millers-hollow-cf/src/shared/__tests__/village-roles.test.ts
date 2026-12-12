import { describe, expect, it } from 'vitest';
import { applyGmAction, buildNightQueue, createInitialRoomState } from '../engine';
import { projectStateFor } from '../projection';
import { computeDeckAndBalance, DEFAULT_DECK_CONFIG } from '../roles';
import type { GmAction, NightStep, Player, RoleId, RoomState } from '../types';

function seat(id: string, role: RoleId, extra: Partial<Player> = {}): Player {
  return { id, name: id, role, alive: true, isCaptain: false, loverId: null, connected: true, isHost: false, ...extra };
}

function room(players: Player[], phase: RoomState['phase'], queue: NightStep[] = [], round = 2): RoomState {
  const s = createInitialRoomState('MH-VIL');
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
const alive = (s: RoomState, id: string) => s.players.find((p) => p.id === id)!.alive;

describe('Elder', () => {
  const table = () =>
    room(
      [seat('w1', 'werewolf'), seat('e', 'elder'), seat('s', 'seer'), seat('h', 'hunter'), seat('v1', 'villager'), seat('v2', 'villager')],
      'NIGHT',
      ['seer', 'werewolf']
    );

  it('survives the first Werewolf attack, not the second', () => {
    let s = run(table(), next, { type: 'WOLF_TARGET', playerId: 'e' }, next);
    expect(alive(s, 'e')).toBe(true);
    expect(s.elderWounded).toBe(true);
    expect(s.dawnSummary).toEqual([]);
    s = run(s, { type: 'SKIP_CAPTAIN' }, { type: 'SKIP_VOTE_TO_NIGHT' }, next, { type: 'WOLF_TARGET', playerId: 'e' }, next);
    expect(alive(s, 'e')).toBe(false);
  });

  it('killed by the vote, strips the village of its powers', () => {
    const s0 = table();
    s0.phase = 'DAY_DEBATE';
    const s = run(s0, { type: 'LYNCH_PLAYER', playerId: 'e' });
    expect(s.powersLost).toBe(true);
    expect(s.nightQueue).toEqual(['werewolf']);
    expect(projectStateFor(s, 'v1').powersLost).toBe(true);
  });

  it('after the powers are lost, a dying Hunter does not shoot', () => {
    const s0 = table();
    s0.phase = 'DAY_DEBATE';
    s0.powersLost = true;
    const s = run(s0, { type: 'LYNCH_PLAYER', playerId: 'h' });
    expect(s.pendingResolutions).toEqual([]);
    expect(s.phase).toBe('NIGHT');
  });
});

describe('Village Idiot', () => {
  const day = () =>
    room([seat('w1', 'werewolf'), seat('i', 'village_idiot'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')], 'DAY_DEBATE');

  it('is spared by the first vote, revealed to everyone, and night falls', () => {
    const s = run(day(), { type: 'LYNCH_PLAYER', playerId: 'i' });
    expect(alive(s, 'i')).toBe(true);
    expect(s.phase).toBe('NIGHT');
    const seen = projectStateFor(s, 'v1').playerView!.roster.find((p) => p.id === 'i')!;
    expect(seen.revealedRole).toBe('village_idiot');
  });

  it('dies if voted out a second time', () => {
    const s0 = day();
    s0.players.find((p) => p.id === 'i')!.revealed = true;
    expect(alive(run(s0, { type: 'LYNCH_PLAYER', playerId: 'i' }), 'i')).toBe(false);
  });
});

describe('Scapegoat', () => {
  it('takes the blame for a tie', () => {
    const s0 = room(
      [seat('w1', 'werewolf'), seat('g', 'scapegoat'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')],
      'DAY_DEBATE'
    );
    const s = run(s0, { type: 'SCAPEGOAT_TIE' });
    expect(alive(s, 'g')).toBe(false);
    expect(s.phase).toBe('NIGHT');
  });

  it('is refused when no Scapegoat lives', () => {
    const s0 = room([seat('w1', 'werewolf'), seat('v1', 'villager')], 'DAY_DEBATE');
    expect(applyGmAction(s0, { type: 'SCAPEGOAT_TIE' }).error).toBeTruthy();
  });
});

describe('Sisters and Brothers', () => {
  const players = [
    seat('a', 'sister'),
    seat('b', 'sister'),
    seat('c', 'brother'),
    seat('d', 'brother'),
    seat('e', 'brother'),
    seat('w1', 'werewolf'),
  ];

  it('wake on Night 1 only, after Cupid', () => {
    expect(buildNightQueue([...players, seat('cu', 'cupid')], 1)).toEqual(['cupid', 'lovers', 'sister', 'brother', 'werewolf']);
    expect(buildNightQueue(players, 2)).toEqual(['werewolf']);
  });

  it('see each other on their card, and nobody else does', () => {
    const s = room(players, 'NIGHT', [], 1);
    expect(projectStateFor(s, 'a').playerView!.siblings).toEqual(['b']);
    expect(projectStateFor(s, 'c').playerView!.siblings).toEqual(['d', 'e']);
    expect(projectStateFor(s, 'w1').playerView!.siblings).toEqual([]);
  });

  it('each set adds its cards to the deck', () => {
    const deck = computeDeckAndBalance(10, { ...DEFAULT_DECK_CONFIG, two_sisters: true, three_brothers: true });
    expect(deck.cards.filter((c) => c === 'sister')).toHaveLength(2);
    expect(deck.cards.filter((c) => c === 'brother')).toHaveLength(3);
  });
});
