import { describe, expect, it } from 'vitest';
import { applyGmAction, buildNightQueue, createInitialRoomState } from '../engine';
import type { GmAction, Player, RoleId, RoomState } from '../types';

function seat(id: string, role: RoleId, extra: Partial<Player> = {}): Player {
  return { id, name: id, role, alive: true, isCaptain: false, loverId: null, connected: true, isHost: false, ...extra };
}

function night(): RoomState {
  const s = createInitialRoomState('MH-DEF');
  s.hostId = 'gm';
  s.players = [
    seat('gm', 'villager', { isHost: true, alive: false }),
    seat('w1', 'werewolf'),
    seat('d', 'defender'),
    seat('wi', 'witch'),
    seat('v1', 'villager'),
    seat('v2', 'villager'),
  ];
  s.phase = 'NIGHT';
  s.round = 2;
  s.nightQueue = ['defender', 'werewolf', 'witch'];
  s.nightStepIndex = 0;
  return s;
}

const run = (s: RoomState, ...actions: GmAction[]) =>
  actions.reduce((acc, a) => {
    const r = applyGmAction(acc, a);
    if (r.error) throw new Error(r.error);
    return r.nextState;
  }, s);

const toDawn = (s: RoomState) => run(s, { type: 'NEXT_NIGHT_STEP' }, { type: 'NEXT_NIGHT_STEP' }, { type: 'NEXT_NIGHT_STEP' });

describe('Defender', () => {
  it('wakes before the werewolves', () => {
    expect(buildNightQueue(night().players, 2)).toEqual(['defender', 'werewolf', 'witch']);
  });

  it('a protected wolf victim survives the night', () => {
    const s = toDawn(run(night(), { type: 'DEFENDER_PROTECT', playerId: 'v1' }, { type: 'WOLF_TARGET', playerId: 'v1' }));
    expect(s.players.find((p) => p.id === 'v1')!.alive).toBe(true);
    expect(s.dawnSummary).toEqual([]);
    expect(s.chronicle.at(-1)?.text ?? '').toMatch(/shielded v1/);
  });

  it('an unprotected victim still dies, and the shield does not stop poison', () => {
    const s = toDawn(
      run(
        night(),
        { type: 'DEFENDER_PROTECT', playerId: 'v2' },
        { type: 'WOLF_TARGET', playerId: 'v1' },
        { type: 'WITCH_SET_POISON', playerId: 'v2' }
      )
    );
    expect(s.players.find((p) => p.id === 'v1')!.alive).toBe(false);
    expect(s.players.find((p) => p.id === 'v2')!.alive).toBe(false);
  });

  it('may protect themselves, but never the same player two nights running', () => {
    const first = toDawn(run(night(), { type: 'DEFENDER_PROTECT', playerId: 'd' }, { type: 'WOLF_TARGET', playerId: 'd' }));
    expect(first.players.find((p) => p.id === 'd')!.alive).toBe(true);
    expect(first.lastProtectedId).toBe('d');

    const nextNight = { ...structuredClone(first), phase: 'NIGHT' as const, nightStepIndex: 0 };
    expect(applyGmAction(nextNight, { type: 'DEFENDER_PROTECT', playerId: 'd' }).error).toMatch(/last night/);
    expect(applyGmAction(nextNight, { type: 'DEFENDER_PROTECT', playerId: 'v1' }).error).toBeUndefined();
  });

  it('the Witch cannot spend her heal on a player the Defender saved', () => {
    const s = run(night(), { type: 'DEFENDER_PROTECT', playerId: 'v1' }, { type: 'WOLF_TARGET', playerId: 'v1' });
    expect(applyGmAction(s, { type: 'WITCH_TOGGLE_HEAL' }).error).toBeTruthy();
  });
});
