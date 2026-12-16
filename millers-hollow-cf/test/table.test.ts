import { env } from 'cloudflare:test';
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

describe('joining and the deal over the wire', () => {
  it('a join to a room nobody hosted is refused instead of creating it', async () => {
    const c = await connect('GHOST1');
    c.send({ type: 'JOIN', name: 'Ana', intent: 'join' });
    expect((await c.next('ERROR')).code).toBe('NO_ROOM');
    // The code is still free to host.
    const host = await connect('GHOST1');
    host.send({ type: 'JOIN', name: 'Gina', intent: 'create' });
    expect((await host.next('SESSION')).isHost).toBe(true);
  });

  it('hosting onto a code already in use is refused', async () => {
    await join('TAKEN1', 'Gina');
    const c = await connect('TAKEN1');
    c.send({ type: 'JOIN', name: 'Max', intent: 'create' });
    expect((await c.next('ERROR')).code).toBe('ROOM_TAKEN');
  });

  it('gives a second "Ana" a distinct name', async () => {
    const gm = await join('NAMES1', 'Gina');
    await join('NAMES1', 'Ana');
    await join('NAMES1', 'ana');
    const s = await gm.next('STATE', (m) => m.state.gmState!.players.length === 3);
    expect(s.state.gmState!.players.map((p) => p.name)).toEqual(['Gina', 'Ana', 'ana 2']);
  });

  it('counts peeks during the deal, from players only', async () => {
    const gm = await join('PEEK1', 'Gina');
    const players = [];
    for (const n of ['Ana', 'Ben', 'Cleo', 'Dev']) players.push(await join('PEEK1', n));
    gm.send({ type: 'GM_ACTION', action: { type: 'CONFIGURE_DECK', deckConfig: { werewolf: 1, seer: true, witch: false, hunter: false, cupid: false, little_girl: false, thief: false } } });
    gm.send({ type: 'GM_ACTION', action: { type: 'START_GAME' } });
    await gm.next('STATE', (m) => m.state.phase === 'DEAL');
    players[0].send({ type: 'PEEKED' });
    players[0].send({ type: 'PEEKED' });
    gm.send({ type: 'PEEKED' });
    const s = await gm.next('STATE', (m) => m.state.peekedIds.length === 1);
    expect(s.state.peekedIds).toEqual([players[0].session.playerId]);
    gm.send({ type: 'GM_ACTION', action: { type: 'BEGIN_NIGHT' } });
    await gm.next('STATE', (m) => m.state.phase === 'NIGHT');
  });

  it('seats devices that waited during the game when the next round opens', async () => {
    const gm = await join('NEXT1', 'Gina');
    for (const n of ['Ana', 'Ben', 'Cleo', 'Dev']) await join('NEXT1', n);
    gm.send({ type: 'GM_ACTION', action: { type: 'CONFIGURE_DECK', deckConfig: { werewolf: 1, seer: true, witch: false, hunter: false, cupid: false, little_girl: false, thief: false } } });
    gm.send({ type: 'GM_ACTION', action: { type: 'START_GAME' } });
    await gm.next('STATE', (m) => m.state.phase === 'DEAL');
    const late = await connect('NEXT1');
    late.send({ type: 'JOIN', name: 'Eli', intent: 'join' });
    expect((await late.next('ERROR')).code).toBe('SEAT_REQUESTED');
    gm.send({ type: 'GM_ACTION', action: { type: 'RESET_TO_LOBBY' } });
    const session = await late.next('SESSION');
    expect(session.isHost).toBe(false);
    const s = await gm.next('STATE', (m) => m.state.phase === 'LOBBY' && m.state.gmState!.players.length === 6);
    expect(s.state.gmState!.seatRequests).toHaveLength(0);
  });

  it('seats waiting devices when the GM deals again without going back to the lobby', async () => {
    const gm = await join('NEXT2', 'Gina');
    for (const n of ['Ana', 'Ben', 'Cleo', 'Dev']) await join('NEXT2', n);
    gm.send({ type: 'GM_ACTION', action: { type: 'CONFIGURE_DECK', deckConfig: { werewolf: 1, seer: true, witch: false, hunter: false, cupid: false, little_girl: false, thief: false } } });
    gm.send({ type: 'GM_ACTION', action: { type: 'START_GAME' } });
    await gm.next('STATE', (m) => m.state.phase === 'DEAL');
    const late = await connect('NEXT2');
    late.send({ type: 'JOIN', name: 'Eli', intent: 'join' });
    expect((await late.next('ERROR')).code).toBe('SEAT_REQUESTED');
    await gm.next('STATE', (m) => m.state.gmState!.seatRequests.length === 1);

    // "Play again, same group" and the mid-game restart both deal straight away.
    gm.send({ type: 'GM_ACTION', action: { type: 'START_GAME' } });
    const session = await late.next('SESSION');
    expect(session.isHost).toBe(false);
    const view = await late.next('STATE');
    expect(view.state.playerView?.me?.name).toBe('Eli');
    const s = await gm.next('STATE', (m) => m.state.phase === 'DEAL' && m.state.gmState!.players.length === 6);
    expect(s.state.gmState!.seatRequests).toHaveLength(0);

    // Undoing the new deal keeps Eli seated: their token must not be orphaned.
    gm.send({ type: 'UNDO' });
    await gm.next('STATE', (m) => m.state.gmState!.players.length === 6);
  });
});
