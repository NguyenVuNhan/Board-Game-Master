import { describe, expect, it } from 'vitest';
import { applyGmAction, buildNightQueue, createInitialRoomState, evaluateWinner, wolvesHaveParity } from '../engine';
import type { GmAction, NightStep, Player, RoleId, RoomState } from '../types';

function seat(id: string, role: RoleId, extra: Partial<Player> = {}): Player {
  return { id, name: id, role, alive: true, isCaptain: false, loverId: null, connected: true, isHost: false, ...extra };
}

function room(players: Player[], queue: NightStep[], round = 2): RoomState {
  const s = createInitialRoomState('MH-LON');
  s.hostId = 'gm';
  s.players = [seat('gm', 'villager', { isHost: true, alive: false }), ...players];
  s.phase = 'NIGHT';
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

describe('Big Bad Wolf', () => {
  const players = () => [
    seat('b', 'big_bad_wolf'),
    seat('w1', 'werewolf'),
    seat('v1', 'villager'),
    seat('v2', 'villager'),
    seat('v3', 'villager'),
    seat('v4', 'villager'),
  ];

  it('takes a second victim while the pack is whole', () => {
    const s = run(room(players(), ['werewolf', 'big_bad_wolf']), { type: 'WOLF_TARGET', playerId: 'v1' }, next, {
      type: 'BIG_BAD_TARGET',
      playerId: 'v2',
    }, next);
    expect(alive(s, 'v1')).toBe(false);
    expect(alive(s, 'v2')).toBe(false);
  });

  it('cannot pick the pack victim or a wolf', () => {
    const s = run(room(players(), ['werewolf', 'big_bad_wolf']), { type: 'WOLF_TARGET', playerId: 'v1' }, next);
    expect(applyGmAction(s, { type: 'BIG_BAD_TARGET', playerId: 'v1' }).error).toBeTruthy();
    expect(applyGmAction(s, { type: 'BIG_BAD_TARGET', playerId: 'w1' }).error).toBeTruthy();
  });

  it('stops hunting alone once a wolf has died', () => {
    const ps = players();
    ps[1].alive = false;
    expect(buildNightQueue(ps, 3, false, true)).toEqual(['werewolf']);
    expect(buildNightQueue(ps, 3, false, false)).toEqual(['werewolf', 'big_bad_wolf']);
  });
});

describe('White Werewolf', () => {
  const players = () => [
    seat('ww', 'white_werewolf'),
    seat('w1', 'werewolf'),
    seat('v1', 'villager'),
    seat('v2', 'villager'),
    seat('v3', 'villager'),
  ];

  it('hunts alone only on even nights', () => {
    expect(buildNightQueue(players(), 2)).toEqual(['werewolf', 'white_werewolf']);
    expect(buildNightQueue(players(), 3)).toEqual(['werewolf']);
  });

  it('can kill a fellow Werewolf', () => {
    const s = run(room(players(), ['werewolf', 'white_werewolf']), { type: 'WOLF_TARGET', playerId: 'v1' }, next, {
      type: 'WHITE_WOLF_TARGET',
      playerId: 'w1',
    }, next);
    expect(alive(s, 'w1')).toBe(false);
    expect(alive(s, 'v1')).toBe(false);
  });

  it('wins only as the last one standing', () => {
    const s = room([seat('ww', 'white_werewolf'), seat('w1', 'werewolf'), seat('v1', 'villager', { alive: false })], []);
    expect(evaluateWinner(s)).toBeNull();
    s.players.find((p) => p.id === 'w1')!.alive = false;
    expect(evaluateWinner(s)?.team).toBe('WHITE_WEREWOLF');
  });

  it('blocks the parity shortcut while alive', () => {
    expect(wolvesHaveParity({ players: [seat('ww', 'white_werewolf'), seat('w1', 'werewolf'), seat('v1', 'villager')] })).toBe(false);
  });
});
