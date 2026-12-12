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

async function startedGame(code: string) {
  const gm = await join(code, 'Gina');
  const players = [];
  for (const n of ['Ana', 'Ben', 'Cleo', 'Dev']) players.push(await join(code, n));
  gm.send({ type: 'GM_ACTION', action: { type: 'CONFIGURE_DECK', deckConfig: { werewolf: 1, seer: true, witch: false, hunter: false, cupid: false, little_girl: false, thief: false } } });
  gm.send({ type: 'GM_ACTION', action: { type: 'START_GAME' } });
  const s = await gm.next('STATE', (m) => m.state.phase === 'NIGHT');
  return { gm, players, recoveryCode: s.state.gmState!.recoveryCode! };
}

describe('Game Master recovery code', () => {
  it('is sent to the GM only', async () => {
    const { recoveryCode, players } = await startedGame('REC1');
    expect(recoveryCode).toMatch(/^[A-Z2-9]{8}$/);
    const view = await players[0].next('STATE');
    expect(JSON.stringify(view.state)).not.toContain(recoveryCode);
  });

  it('moves the host seat to a new device, retires the old one, and works only once', async () => {
    const { gm, players, recoveryCode } = await startedGame('REC2');

    const phone = await connect('REC2');
    phone.send({ type: 'JOIN', name: 'Gina', recoveryCode: 'WRONG123' });
    expect((await phone.next('ERROR')).code).toBe('RECOVERY_FAILED');

    phone.send({ type: 'JOIN', name: 'Gina', recoveryCode: recoveryCode.toLowerCase() });
    const session = await phone.next('SESSION');
    expect(session.isHost).toBe(true);
    expect(session.playerId).toBe(gm.session.playerId);
    const fresh = await phone.next('STATE');
    expect(fresh.state.isHostView).toBe(true);
    expect(fresh.state.gmState!.recoveryCode).not.toBe(recoveryCode);

    expect((await gm.next('ERROR')).code).toBe('HOST_MOVED');
    gm.send({ type: 'GM_ACTION', action: { type: 'NEXT_NIGHT_STEP' } });
    expect((await gm.next('ERROR')).code).toBe('UNAUTHENTICATED');

    // The old GM token no longer opens the host seat.
    const oldGm = await connect('REC2');
    oldGm.send({ type: 'JOIN', name: 'Gina', reconnectToken: gm.session.reconnectToken });
    expect((await oldGm.next('ERROR')).code).toBe('SEAT_REQUESTED');

    // The used code is dead.
    const thief = await connect('REC2');
    thief.send({ type: 'JOIN', name: 'x', recoveryCode });
    expect((await thief.next('ERROR')).code).toBe('RECOVERY_FAILED');

    // Players were never told.
    expect(players[0].session.isHost).toBe(false);
  });

  it('locks out after ten wrong codes', async () => {
    const { recoveryCode } = await startedGame('REC3');
    const guesser = await connect('REC3');
    for (let i = 0; i < 10; i++) {
      guesser.send({ type: 'JOIN', name: 'x', recoveryCode: `BAD${i}XXXX` });
      await guesser.next('ERROR');
    }
    guesser.send({ type: 'JOIN', name: 'x', recoveryCode });
    const err = await guesser.next('ERROR');
    expect(err.code).toBe('RECOVERY_FAILED');
    expect(err.message).toMatch(/too many/i);
  });
});
