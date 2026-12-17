import { describe, expect, it } from 'vitest';
import {
  applyGmAction,
  createInitialRoomState,
  evaluateWinner,
  hunterCanStillShoot,
  parityIsDecided,
  wolvesHaveParity,
} from '../engine';
import type { Player, RoleId, RoomState } from '../types';

function seat(id: string, role: RoleId, extra: Partial<Player> = {}): Player {
  return { id, name: id, role, alive: true, isCaptain: false, loverId: null, connected: true, isHost: false, ...extra };
}

function makeRoom(players: Player[], extra: Partial<RoomState> = {}): RoomState {
  const s = createInitialRoomState('MH-PH');
  s.hostId = 'gm';
  s.players = [seat('gm', 'villager', { isHost: true, alive: false }), ...players];
  return Object.assign(s, extra);
}

describe('parity with a living Hunter', () => {
  it('does not auto-win at parity while a village-side Hunter can still shoot', () => {
    const s = makeRoom(
      [seat('w1', 'werewolf'), seat('w2', 'werewolf'), seat('h', 'hunter'), seat('v1', 'villager')],
      { phase: 'DAY_DEBATE', round: 2, tableRules: { wolvesAutoWinAtParity: true } }
    );

    expect(wolvesHaveParity(s)).toBe(true);
    expect(hunterCanStillShoot(s)).toBe(true);
    expect(parityIsDecided(s)).toBe(false);
    expect(evaluateWinner(s)).toBeNull();
  });

  it('auto-wins once the Hunter has died or lost their power', () => {
    const deadHunter = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('w2', 'werewolf'),
        seat('h', 'hunter', { alive: false }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 2, tableRules: { wolvesAutoWinAtParity: true } }
    );
    expect(hunterCanStillShoot(deadHunter)).toBe(false);
    expect(parityIsDecided(deadHunter)).toBe(true);
    expect(evaluateWinner(deadHunter)?.team).toBe('WEREWOLF');

    const powerlessHunter = makeRoom(
      [seat('w1', 'werewolf'), seat('w2', 'werewolf'), seat('h', 'hunter'), seat('v1', 'villager')],
      { phase: 'DAY_DEBATE', round: 2, powersLost: true, tableRules: { wolvesAutoWinAtParity: true } }
    );
    expect(hunterCanStillShoot(powerlessHunter)).toBe(false);
    expect(parityIsDecided(powerlessHunter)).toBe(true);
    expect(evaluateWinner(powerlessHunter)?.team).toBe('WEREWOLF');
  });

  it('does not block parity when the Hunter is infected (wolf-side)', () => {
    const s = makeRoom(
      [
        seat('w1', 'werewolf'),
        seat('h', 'hunter', { wolfSide: true }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      { phase: 'DAY_DEBATE', round: 2, tableRules: { wolvesAutoWinAtParity: true } }
    );

    expect(wolvesHaveParity(s)).toBe(true);
    expect(hunterCanStillShoot(s)).toBe(false);
    expect(parityIsDecided(s)).toBe(true);
    expect(evaluateWinner(s)?.team).toBe('WEREWOLF');
  });

  it('refuses DECLARE_WOLF_WIN while a village-side Hunter can still shoot', () => {
    const s = makeRoom(
      [seat('w1', 'werewolf'), seat('w2', 'werewolf'), seat('h', 'hunter'), seat('v1', 'villager')],
      { phase: 'DAY_DEBATE', round: 2 }
    );

    const res = applyGmAction(s, { type: 'DECLARE_WOLF_WIN' });
    expect(res.error).toBe('The Hunter can still shoot, so the pack has not won yet.');
    expect(res.nextState).toBe(s);
  });
});
