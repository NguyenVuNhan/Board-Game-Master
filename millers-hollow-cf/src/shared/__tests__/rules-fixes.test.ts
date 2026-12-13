import { describe, expect, it } from 'vitest';
import { applyGmAction, buildNightQueue, createInitialRoomState, evaluateWinner } from '../engine';
import { projectStateFor } from '../projection';
import { recommendedWolves } from '../roles';
import type { GmAction, NightStep, Player, RoleId, RoomState } from '../types';

function seat(id: string, role: RoleId, extra: Partial<Player> = {}): Player {
  return { id, name: id, role, alive: true, isCaptain: false, loverId: null, connected: true, isHost: false, ...extra };
}

function night(players: Player[], queue: NightStep[], round = 2): RoomState {
  const s = createInitialRoomState('MH-RUL');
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

describe('Little Girl caught peeking', () => {
  const table = () =>
    night(
      [seat('w1', 'werewolf'), seat('d', 'defender'), seat('lg', 'little_girl'), seat('v1', 'villager'), seat('v2', 'villager')],
      ['defender', 'werewolf']
    );

  it('dies even when the Defender protected her', () => {
    const s = run(table(), { type: 'DEFENDER_PROTECT', playerId: 'lg' }, { type: 'TOGGLE_LITTLE_GIRL_CAUGHT' }, next, next);
    expect(s.players.find((p) => p.id === 'lg')!.alive).toBe(false);
  });
});

describe('dead roles cannot act', () => {
  const table = () =>
    night(
      [
        seat('w1', 'werewolf'),
        seat('s', 'seer', { alive: false }),
        seat('wi', 'witch', { alive: false }),
        seat('d', 'defender', { alive: false }),
        seat('v1', 'villager'),
        seat('v2', 'villager'),
      ],
      ['seer', 'defender', 'werewolf', 'witch']
    );

  it('refuses the dead Seer, Defender and Witch', () => {
    const s = table();
    expect(applyGmAction(s, { type: 'SEER_INSPECT', playerId: 'v1' }).error).toMatch(/dead/);
    expect(applyGmAction(s, { type: 'DEFENDER_PROTECT', playerId: 'v1' }).error).toMatch(/dead/);
    expect(applyGmAction(s, { type: 'WITCH_SET_POISON', playerId: 'v1' }).error).toMatch(/dead/);
    expect(applyGmAction(s, { type: 'WITCH_TOGGLE_HEAL' }).error).toMatch(/dead/);
  });

  it('still lets the GM read the bluff call and move on', () => {
    const s = run(table(), next, next);
    expect(s.nightStepIndex).toBe(2);
  });

  it('refuses night actions outside the night', () => {
    const s = table();
    s.phase = 'DAY_DEBATE';
    expect(applyGmAction(s, { type: 'WOLF_TARGET', playerId: 'v1' }).error).toBeTruthy();
  });
});

describe('dawn secrecy', () => {
  it('players see who died, never their card or how', () => {
    const s0 = night(
      [seat('w1', 'werewolf'), seat('wi', 'witch'), seat('v1', 'villager'), seat('v2', 'villager'), seat('v3', 'villager')],
      ['werewolf', 'witch']
    );
    const s = run(s0, { type: 'WOLF_TARGET', playerId: 'v1' }, next, { type: 'WITCH_SET_POISON', playerId: 'v2' }, next);
    expect(s.dawnSummary.join(' ')).toContain('poisoned');
    const seen = projectStateFor(s, 'v3').dawnSummary;
    expect(seen).toEqual(['v1', 'v2']);
    expect(seen.join(' ')).not.toMatch(/poison|devoured|Villager/);
    expect(JSON.stringify(projectStateFor(s, 'v3').dawnMsgs)).not.toMatch(/villager/i);
    expect(projectStateFor(s, 'gm').dawnSummary.join(' ')).toContain('poisoned');
  });
});

describe('nobody wins when nobody survives', () => {
  it('declares no winner side', () => {
    const s = createInitialRoomState('MH-NOB');
    s.players = [seat('w1', 'werewolf', { alive: false }), seat('v1', 'villager', { alive: false })];
    expect(evaluateWinner(s)?.team).toBe('NOBODY');
  });
});

describe('Thief with the only Werewolf among the spares', () => {
  it('must take the Werewolf card', () => {
    const s0 = night(
      [seat('t', 'thief'), seat('s', 'seer'), seat('v1', 'villager'), seat('v2', 'villager')],
      ['thief', 'seer'],
      1
    );
    s0.spareCards = ['werewolf', 'villager'];
    expect(applyGmAction(s0, next).error).toMatch(/must take the Werewolf/);
    const s = run(s0, { type: 'THIEF_SWAP', spareIndex: 0 }, next);
    expect(s.players.find((p) => p.id === 't')!.role).toBe('werewolf');
  });
});

describe('Cupid and the Lovers', () => {
  const table = () =>
    night(
      [seat('c', 'cupid'), seat('w1', 'werewolf'), seat('a', 'villager'), seat('b', 'villager'), seat('v', 'villager')],
      buildNightQueue(
        [seat('c', 'cupid'), seat('w1', 'werewolf'), seat('a', 'villager'), seat('b', 'villager')],
        1
      ),
      1
    );

  it('the Lovers wake right after Cupid on Night 1 only', () => {
    expect(table().nightQueue).toEqual(['cupid', 'lovers', 'werewolf']);
    expect(buildNightQueue(table().players, 2)).toEqual(['werewolf']);
  });

  it('re-picking writes the binding to the story once', () => {
    const s = run(
      table(),
      { type: 'CUPID_TOGGLE', playerId: 'a' },
      { type: 'CUPID_TOGGLE', playerId: 'v' },
      { type: 'CUPID_TOGGLE', playerId: 'v' },
      { type: 'CUPID_TOGGLE', playerId: 'b' },
      next
    );
    const lines = s.chronicle.filter((e) => e.text.startsWith('Cupid bound'));
    expect(lines.map((e) => e.text)).toEqual(['Cupid bound a and b as Lovers.']);
  });
});

describe('recommended Werewolves', () => {
  it('follows the box for 8 to 18 players', () => {
    expect([5, 8, 11, 12, 17, 18].map(recommendedWolves)).toEqual([1, 2, 2, 3, 3, 4]);
  });
});
