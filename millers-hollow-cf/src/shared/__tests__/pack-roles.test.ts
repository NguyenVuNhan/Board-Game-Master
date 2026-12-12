import { describe, expect, it } from 'vitest';
import { applyGmAction, buildNightQueue, createInitialRoomState, evaluateWinner } from '../engine';
import { projectStateFor } from '../projection';
import type { GmAction, NightStep, Player, RoleId, RoomState } from '../types';

function seat(id: string, role: RoleId, extra: Partial<Player> = {}): Player {
  return { id, name: id, role, alive: true, isCaptain: false, loverId: null, connected: true, isHost: false, ...extra };
}

function room(players: Player[], phase: RoomState['phase'], queue: NightStep[] = [], round = 1): RoomState {
  const s = createInitialRoomState('MH-PAK');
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
const get = (s: RoomState, id: string) => s.players.find((p) => p.id === id)!;

describe('Wolf-Hound', () => {
  const table = () =>
    room([seat('h', 'wolf_hound'), seat('w1', 'werewolf'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')], 'NIGHT', [
      'wolf_hound',
      'werewolf',
    ]);

  it('wakes on Night 1 before the pack', () => {
    expect(buildNightQueue(table().players, 1)).toEqual(['wolf_hound', 'werewolf']);
    expect(buildNightQueue(table().players, 2)).toEqual(['werewolf']);
  });

  it('choosing the wolves joins the pack, and the pack learns of it', () => {
    const s = run(table(), { type: 'WOLF_HOUND_CHOOSE', wolf: true }, next);
    expect(get(s, 'h').wolfSide).toBe(true);
    expect(projectStateFor(s, 'w1').playerView!.fellowWolves).toContain('h');
    expect(projectStateFor(s, 'h').playerView!.me!.wolfSide).toBe(true);
    expect(applyGmAction(s, { type: 'WOLF_TARGET', playerId: 'h' }).error).toMatch(/own/);
  });

  it('a hound on the pack counts toward the Werewolf win', () => {
    const s = room([seat('h', 'wolf_hound', { wolfSide: true }), seat('v1', 'villager', { alive: false })], 'DAY_DEBATE');
    expect(evaluateWinner(s)?.team).toBe('WEREWOLF');
  });
});

describe('Wild Child', () => {
  const table = () =>
    room([seat('c', 'wild_child'), seat('w1', 'werewolf'), seat('m', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')], 'NIGHT', [
      'wild_child',
      'werewolf',
    ]);

  it('cannot choose themself', () => {
    expect(applyGmAction(table(), { type: 'WILD_CHILD_MODEL', playerId: 'c' }).error).toBeTruthy();
  });

  it('turns wolf when the role model dies', () => {
    const s = run(table(), { type: 'WILD_CHILD_MODEL', playerId: 'm' }, next, { type: 'WOLF_TARGET', playerId: 'm' }, next);
    expect(get(s, 'm').alive).toBe(false);
    expect(get(s, 'c').wolfSide).toBe(true);
    expect(projectStateFor(s, 'c').playerView!.roleModel).toBe('m');
  });
});

describe('Accursed Wolf-Father', () => {
  const table = () =>
    room(
      [seat('f', 'accursed_wolf_father'), seat('s', 'seer'), seat('wi', 'witch'), seat('v1', 'villager'), seat('v2', 'villager')],
      'NIGHT',
      ['werewolf', 'witch'],
      2
    );

  it('infects the victim instead of killing them, once per game', () => {
    const s = run(table(), { type: 'WOLF_TARGET', playerId: 's' }, { type: 'FATHER_TOGGLE_INFECT' }, next, next);
    expect(get(s, 's').alive).toBe(true);
    expect(get(s, 's').wolfSide).toBe(true);
    expect(s.infectUsed).toBe(true);
    expect(s.dawnSummary).toEqual([]);
    expect(projectStateFor(s, 's').playerView!.fellowWolves).toEqual(['f']);
  });

  it('the Witch cannot heal an infected victim', () => {
    const s = run(table(), { type: 'WOLF_TARGET', playerId: 's' }, { type: 'FATHER_TOGGLE_INFECT' }, next);
    expect(applyGmAction(s, { type: 'WITCH_TOGGLE_HEAL' }).error).toMatch(/infected/);
  });

  it('cannot infect twice', () => {
    const s0 = table();
    s0.infectUsed = true;
    const s = run(s0, { type: 'WOLF_TARGET', playerId: 's' });
    expect(applyGmAction(s, { type: 'FATHER_TOGGLE_INFECT' }).error).toMatch(/already/);
  });
});
