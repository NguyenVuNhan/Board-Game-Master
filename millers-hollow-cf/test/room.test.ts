import { env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import type { ClientMsg, ServerMsg } from '../src/shared/types';

type Msg<T extends ServerMsg['type']> = Extract<ServerMsg, { type: T }>;

/** Opens a WebSocket to a room through the Worker entrypoint and buffers every server message. */
async function connect(code: string) {
  const res = await exports.default.fetch(`https://example.com/parties/werewolf-room/${code}`, {
    headers: { Upgrade: 'websocket' },
  });
  expect(res.status).toBe(101);
  const ws = res.webSocket!;
  ws.accept();

  const inbox: ServerMsg[] = [];
  const waiters: Array<() => void> = [];
  ws.addEventListener('message', (e) => {
    inbox.push(JSON.parse(e.data as string) as ServerMsg);
    waiters.splice(0).forEach((w) => w());
  });

  return {
    ws,
    send(msg: ClientMsg) {
      ws.send(JSON.stringify(msg));
    },
    /** Reads the stream in order: drops messages until one matches type/predicate, then returns it. */
    async next<T extends ServerMsg['type']>(type: T, pred: (m: Msg<T>) => boolean = () => true): Promise<Msg<T>> {
      const deadline = Date.now() + 3000;
      for (;;) {
        const i = inbox.findIndex((m) => m.type === type && pred(m as Msg<T>));
        if (i >= 0) return inbox.splice(0, i + 1)[i] as Msg<T>;
        if (Date.now() > deadline) throw new Error(`Timed out waiting for ${type}; inbox: ${JSON.stringify(inbox)}`);
        await new Promise<void>((r) => {
          waiters.push(r);
          setTimeout(r, 50);
        });
      }
    },
    close() {
      ws.close(1000, 'bye');
    },
  };
}

async function join(code: string, name: string, reconnectToken?: string) {
  const c = await connect(code);
  c.send({ type: 'JOIN', name, reconnectToken });
  const session = await c.next('SESSION');
  return { ...c, session };
}

const stubFor = (code: string) => env.WerewolfRoom.get(env.WerewolfRoom.idFromName(code));

describe('WerewolfRoom Durable Object', () => {
  it('makes the first joiner GM and restores a seat by reconnect token', async () => {
    const gm = await join('JOIN1', 'Gina');
    expect(gm.session.isHost).toBe(true);

    const alice = await join('JOIN1', 'Alice');
    expect(alice.session.isHost).toBe(false);
    alice.close();

    // GM sees Alice go offline.
    await gm.next('STATE', (m) => m.state.gmState?.players.find((p) => p.name === 'Alice')?.connected === false);

    const again = await join('JOIN1', 'ignored', alice.session.reconnectToken);
    expect(again.session.playerId).toBe(alice.session.playerId);
    expect(again.session.reconnectToken).toBe(alice.session.reconnectToken);
    const state = await gm.next('STATE', (m) =>
      m.state.gmState?.players.find((p) => p.id === alice.session.playerId)?.connected === true
    );
    expect(state.state.gmState?.players.filter((p) => !p.isHost)).toHaveLength(1);
  });

  it('rejects GM-only messages from non-host players with FORBIDDEN', async () => {
    await join('AUTH1', 'Gina');
    const bob = await join('AUTH1', 'Bob');

    bob.send({ type: 'GM_ACTION', action: { type: 'START_GAME' } });
    expect((await bob.next('ERROR')).code).toBe('FORBIDDEN');
    bob.send({ type: 'UNDO' });
    expect((await bob.next('ERROR')).code).toBe('FORBIDDEN');
    bob.send({ type: 'TIMER_CONTROL', op: 'START', seconds: 5 });
    expect((await bob.next('ERROR')).code).toBe('FORBIDDEN');

    const stranger = await connect('AUTH1');
    stranger.send({ type: 'UNDO' });
    expect((await stranger.next('ERROR')).code).toBe('UNAUTHENTICATED');
  });

  it('never sends gmState to players', async () => {
    const gm = await join('PROJ1', 'Gina');
    const pat = await join('PROJ1', 'Pat');
    const gmState = await gm.next('STATE', (m) => (m.state.gmState?.players.length ?? 0) === 2);
    expect(gmState.state.isHostView).toBe(true);
    const patState = await pat.next('STATE');
    expect(patState.state.gmState).toBeUndefined();
    expect(patState.state.isHostView).toBe(false);
  });

  it('undoes the last GM action from the SQLite stack and persists it', async () => {
    const gm = await join('UNDO1', 'Gina');
    const kim = await join('UNDO1', 'Kim');
    await gm.next('STATE', (m) => m.state.gmState?.players.length === 2);

    gm.send({ type: 'GM_ACTION', action: { type: 'KICK_PLAYER', playerId: kim.session.playerId } });
    const kicked = await gm.next('STATE', (m) => m.state.gmState?.players.length === 1);
    expect(kicked.state.gmState?.undoDepth).toBe(1);

    gm.send({ type: 'UNDO' });
    const restored = await gm.next('STATE', (m) => m.state.gmState?.players.length === 2);
    expect(restored.state.gmState?.undoDepth).toBe(0);

    gm.send({ type: 'UNDO' });
    expect((await gm.next('ERROR')).code).toBe('NO_UNDO');

    await runInDurableObject(stubFor('UNDO1'), async (_obj, state) => {
      const rows = state.storage.sql.exec('SELECT COUNT(*) AS c FROM undo_stack').toArray();
      expect(rows[0].c).toBe(0);
      const meta = state.storage.sql.exec('SELECT state_json FROM room_meta WHERE id = 1').one();
      expect(JSON.parse(meta.state_json as string).players).toHaveLength(2);
    });
  });

  it('schedules a Durable Object alarm for a running timer and lets a GM clock run into overtime', async () => {
    const gm = await join('TIME1', 'Gina');
    gm.send({ type: 'TIMER_CONTROL', op: 'START', seconds: 1 });
    const started = await gm.next('STATE', (m) => m.state.timer.running);

    const alarm = await runInDurableObject(stubFor('TIME1'), (_obj, state) => state.storage.getAlarm());
    expect(alarm).toBe(started.state.timer.endsAtMs);

    // Miniflare fires the alarm on schedule; with a Game Master the clock keeps going past zero.
    await new Promise((r) => setTimeout(r, 2300));
    gm.send({ type: 'TIMER_CONTROL', op: 'PAUSE' });
    const paused = await gm.next('STATE', (m) => !m.state.timer.running);
    expect(paused.state.timer.remainingSeconds).toBeLessThan(0);
    expect(paused.state.timer.endsAtMs).toBeNull();
  });

  it('schedules an idle purge when the last socket closes and wipes storage on alarm', async () => {
    const gm = await join('IDLE1', 'Gina');
    gm.close();

    const stub = stubFor('IDLE1');
    let alarm: number | null = null;
    for (let i = 0; i < 40 && alarm === null; i++) {
      await new Promise((r) => setTimeout(r, 25));
      alarm = await runInDurableObject(stub, (_obj, state) => state.storage.getAlarm());
    }
    expect(alarm).not.toBeNull();
    expect(alarm! - Date.now()).toBeGreaterThan(5 * 60 * 60 * 1000);

    expect(await runDurableObjectAlarm(stub)).toBe(true);
    await runInDurableObject(stub, (_obj, state) => {
      const tables = state.storage.sql
        .exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'room_meta'")
        .toArray();
      expect(tables).toHaveLength(0);
    });
  });
});
