import { env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import type { ClientMsg, GameMode, ServerMsg } from '../src/shared/types';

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

async function join(
  code: string,
  name: string,
  reconnectToken?: string,
  intent?: 'create' | 'join',
  mode?: GameMode
) {
  const c = await connect(code);
  c.send({ type: 'JOIN', name, reconnectToken, intent, mode });
  const session = await c.next('SESSION');
  return { ...c, session };
}

const stubFor = (code: string) => env.WerewolfRoom.get(env.WerewolfRoom.idFromName(code));

async function startNoGmNight(code: string) {
  const host = await join(code, 'Host', undefined, 'create', 'NO_GM');
  const players = [];
  for (const name of ['Ana', 'Ben', 'Cleo']) {
    players.push(await join(code, name, undefined, 'join'));
  }
  host.send({
    type: 'GM_ACTION',
    action: {
      type: 'CONFIGURE_DECK',
      deckConfig: {
        werewolf: 1,
        seer: false,
        witch: false,
        hunter: false,
        cupid: false,
        little_girl: false,
        thief: false,
      },
    },
  });
  host.send({ type: 'GM_ACTION', action: { type: 'START_GAME' } });
  await host.next('STATE', (m) => m.state.phase === 'DEAL');
  host.send({ type: 'GM_ACTION', action: { type: 'BEGIN_NIGHT' } });
  await host.next('STATE', (m) => m.state.phase === 'NIGHT');
  return { host, players };
}

describe('NO_GM room wiring', () => {
  it('creating with mode NO_GM seats the host as a player and deals them a card', async () => {
    const host = await join('NOGM_CREATE', 'Host', undefined, 'create', 'NO_GM');
    expect(host.session.isHost).toBe(true);

    for (const name of ['Ana', 'Ben', 'Cleo']) {
      await join('NOGM_CREATE', name, undefined, 'join');
    }

    const lobby = await host.next(
      'STATE',
      (m) => m.state.mode === 'NO_GM' && (m.state.gmState?.players.length ?? 0) === 4
    );
    expect(lobby.state.isHostView).toBe(true);
    expect(lobby.state.gmState?.players.find((p) => p.id === host.session.playerId)).toMatchObject({
      isHost: false,
      alive: true,
    });

    host.send({
      type: 'GM_ACTION',
      action: {
        type: 'CONFIGURE_DECK',
        deckConfig: {
          werewolf: 1,
          seer: false,
          witch: false,
          hunter: false,
          cupid: false,
          little_girl: false,
          thief: false,
        },
      },
    });
    host.send({ type: 'GM_ACTION', action: { type: 'START_GAME' } });

    const dealt = await host.next('STATE', (m) => m.state.phase === 'DEAL');
    expect(dealt.state.mode).toBe('NO_GM');
    expect(dealt.state.isHostView).toBe(false);
    expect(dealt.state.gmState).toBeUndefined();
    expect(dealt.state.playerView?.me?.id).toBe(host.session.playerId);
    expect(dealt.state.playerView?.me?.alive).toBe(true);

    host.send({ type: 'PEEKED' });
    const peeked = await host.next('STATE', (m) => m.state.peekedIds.includes(host.session.playerId));
    expect(peeked.state.peekedIds).toContain(host.session.playerId);
  });

  it('a player can send PLAYER_ACTION in NO_GM and is refused in GM mode', async () => {
    await join('NOGM_ACT_GM', 'Gina', undefined, 'create', 'GM');
    const gmPlayer = await join('NOGM_ACT_GM', 'Alice', undefined, 'join');
    gmPlayer.send({ type: 'PLAYER_ACTION', action: { type: 'NIGHT_DONE', seq: 1 } });
    expect((await gmPlayer.next('ERROR')).code).toBe('FORBIDDEN');

    const { players } = await startNoGmNight('NOGM_ACT_OK');
    const p1 = players[0];
    await p1.next('STATE', (m) => m.state.phase === 'NIGHT');

    p1.send({ type: 'PLAYER_ACTION', action: { type: 'NIGHT_DONE', seq: 1 } });
    const afterDone = await p1.next('STATE', (m) => m.state.phase === 'NIGHT');
    expect(afterDone.state.mode).toBe('NO_GM');

    p1.send({ type: 'PLAYER_ACTION', action: { type: 'BALLOT', seq: 1, targetId: p1.session.playerId } });
    expect((await p1.next('ERROR')).code).toBe('INVALID_ACTION');
  });

  it('the NO_GM host cannot send night GM actions or UNDO', async () => {
    const { host } = await startNoGmNight('NOGM_FORBID');

    host.send({ type: 'GM_ACTION', action: { type: 'NEXT_NIGHT_STEP' } });
    expect((await host.next('ERROR')).code).toBe('FORBIDDEN');

    host.send({ type: 'UNDO' });
    expect((await host.next('ERROR')).code).toBe('NO_UNDO');
  });

  it('the night advances on its own by alarm', async () => {
    const { host } = await startNoGmNight('NOGM_ALARM');
    const stub = stubFor('NOGM_ALARM');

    await runInDurableObject(stub, (instance) => {
      (instance as unknown as { state: { auto: { wakeAt: number } } }).state.auto.wakeAt = 0;
    });
    expect(await runDurableObjectAlarm(stub)).toBe(true);

    const after = await host.next('STATE');
    expect(after.state.phase).not.toBe('NIGHT');
  });

  it('an alarm that fires before the wake time re-arms itself instead of stalling the night', async () => {
    await startNoGmNight('NOGM_EARLY');
    const stub = stubFor('NOGM_EARLY');
    const future = Date.now() + 60_000;
    await runInDurableObject(stub, async (instance, ctx) => {
      (instance as unknown as { state: { auto: { wakeAt: number } } }).state.auto.wakeAt = future;
      await ctx.storage.setAlarm(Date.now() + 10);
    });
    await runDurableObjectAlarm(stub);
    const alarm = await runInDurableObject(stub, (_instance, ctx) => ctx.storage.getAlarm());
    expect(alarm).toBe(future);
  });

  it('host reconnecting mid-night gets table and player view, never gmState', async () => {
    const { host } = await startNoGmNight('NOGM_RECONN');
    host.close();

    const again = await join('NOGM_RECONN', 'ignored', host.session.reconnectToken);
    expect(again.session.isHost).toBe(true);
    expect(again.session.playerId).toBe(host.session.playerId);

    const state = await again.next('STATE');
    expect(state.state.mode).toBe('NO_GM');
    expect(state.state.isHostView).toBe(false);
    expect(state.state.gmState).toBeUndefined();
    expect(state.state.playerView?.me?.id).toBe(host.session.playerId);
    expect(state.state.phase).toBe('NIGHT');
  });

  it('rejects a 19th seat in NO_GM at 18', async () => {
    await join('NOGM_FULL', 'P1', undefined, 'create', 'NO_GM');
    for (let i = 2; i <= 18; i++) {
      await join('NOGM_FULL', `P${i}`, undefined, 'join');
    }

    const nineteenth = await connect('NOGM_FULL');
    nineteenth.send({ type: 'JOIN', name: 'P19', intent: 'join' });
    const err = await nineteenth.next('ERROR');
    expect(err.code).toBe('ROOM_FULL');
    expect(err.message).toBe('Room is full (max 18 players).');
  });
});
