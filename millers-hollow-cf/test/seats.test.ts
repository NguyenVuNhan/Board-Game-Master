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

/** GM + 4 players, roles dealt. */
async function startedGame(code: string) {
  const gm = await join(code, 'Gina');
  const players = [];
  for (const n of ['Ana', 'Ben', 'Cleo', 'Dev']) players.push(await join(code, n));
  gm.send({ type: 'GM_ACTION', action: { type: 'CONFIGURE_DECK', deckConfig: { werewolf: 1, seer: true, witch: false, hunter: false, cupid: false, little_girl: false, thief: false } } });
  gm.send({ type: 'GM_ACTION', action: { type: 'START_GAME' } });
  await gm.next('STATE', (m) => m.state.phase === 'NIGHT');
  return { gm, players };
}

describe('seats after the deal', () => {
  it('a kicked player is told so on reconnect instead of re-joining', async () => {
    const gm = await join('KICK2', 'Gina');
    const ana = await join('KICK2', 'Ana');
    gm.send({ type: 'GM_ACTION', action: { type: 'KICK_PLAYER', playerId: ana.session.playerId } });
    await gm.next('STATE', (m) => m.state.gmState!.players.length === 1);

    const back = await connect('KICK2');
    back.send({ type: 'JOIN', name: 'Ana', reconnectToken: ana.session.reconnectToken });
    expect((await back.next('ERROR')).code).toBe('KICKED');

    // Undoing the kick makes the old token work again.
    gm.send({ type: 'UNDO' });
    await gm.next('STATE', (m) => m.state.gmState!.players.length === 2);
    const again = await join('KICK2', 'Ana', ana.session.reconnectToken);
    expect(again.session.playerId).toBe(ana.session.playerId);
  });

  it('a new device asks for a seat, the GM hands over the offline seat, and the old token dies', async () => {
    const { gm, players } = await startedGame('SEAT1');
    const ben = players[1];
    ben.close();
    await gm.next('STATE', (m) => m.state.gmState!.players.find((p) => p.name === 'Ben')?.connected === false);

    const phone = await connect('SEAT1');
    phone.send({ type: 'JOIN', name: 'Ben' });
    expect((await phone.next('ERROR')).code).toBe('SEAT_REQUESTED');
    const req = (await gm.next('STATE', (m) => m.state.gmState!.seatRequests.length === 1)).state.gmState!.seatRequests[0];
    expect(req.name).toBe('Ben');

    // Players never learn about requests.
    const ana = players[0];
    const anaView = await ana.next('STATE');
    expect(JSON.stringify(anaView.state)).not.toContain(req.requestId);

    // Non-host cannot assign.
    ana.send({ type: 'SEAT_ASSIGN', requestId: req.requestId, playerId: ana.session.playerId });
    expect((await ana.next('ERROR')).code).toBe('FORBIDDEN');

    gm.send({ type: 'SEAT_ASSIGN', requestId: req.requestId, playerId: ben.session.playerId });
    const session = await phone.next('SESSION');
    expect(session.playerId).toBe(ben.session.playerId);
    expect(session.reconnectToken).not.toBe(ben.session.reconnectToken);
    const view = await phone.next('STATE');
    expect(view.state.playerView?.me?.name).toBe('Ben');
    await gm.next('STATE', (m) => m.state.gmState!.seatRequests.length === 0);

    // The lost device's token no longer opens the seat.
    const oldPhone = await connect('SEAT1');
    oldPhone.send({ type: 'JOIN', name: 'Ben', reconnectToken: ben.session.reconnectToken });
    expect((await oldPhone.next('ERROR')).code).toBe('SEAT_REQUESTED');
  });

  it('refuses to hand over a seat that is still connected', async () => {
    const { gm, players } = await startedGame('SEAT2');
    const phone = await connect('SEAT2');
    phone.send({ type: 'JOIN', name: 'Ana' });
    await phone.next('ERROR');
    const req = (await gm.next('STATE', (m) => m.state.gmState!.seatRequests.length === 1)).state.gmState!.seatRequests[0];
    gm.send({ type: 'SEAT_ASSIGN', requestId: req.requestId, playerId: players[0].session.playerId });
    expect((await gm.next('ERROR')).code).toBe('SEAT_TAKEN');

    gm.send({ type: 'SEAT_DENY', requestId: req.requestId });
    expect((await phone.next('ERROR')).code).toBe('SEAT_DENIED');
    await gm.next('STATE', (m) => m.state.gmState!.seatRequests.length === 0);
  });

  it('closing one of two tabs keeps the player online', async () => {
    const gm = await join('TABS1', 'Gina');
    const tab1 = await join('TABS1', 'Ana');
    const tab2 = await join('TABS1', 'Ana', tab1.session.reconnectToken);
    tab1.close();
    // Let the close land, then poke the room for a fresh state.
    await new Promise((r) => setTimeout(r, 200));
    gm.send({ type: 'TIMER_CONTROL', op: 'RESET', seconds: 77 });
    const s = await gm.next('STATE', (m) => m.state.timer.remainingSeconds === 77);
    expect(s.state.gmState!.players.find((p) => p.name === 'Ana')?.connected).toBe(true);
    tab2.close();
    await gm.next('STATE', (m) => m.state.gmState!.players.find((p) => p.name === 'Ana')?.connected === false);
  });
});
