import { env, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import type { ClientMsg, ServerMsg } from '../src/shared/types';

type Msg<T extends ServerMsg['type']> = Extract<ServerMsg, { type: T }>;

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
    send(msg: ClientMsg) {
      ws.send(JSON.stringify(msg));
    },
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

describe('GM timer settings and overtime', () => {
  it('SET_BASE clamps and sets baseSeconds', async () => {
    const code = 'TIM001';
    const host = await connect(code);
    host.send({ type: 'JOIN', name: 'GM', intent: 'create' });
    await host.next('STATE');

    host.send({ type: 'TIMER_CONTROL', op: 'SET_BASE', seconds: 300 });
    const s1 = await host.next('STATE', (m) => m.state.timer.baseSeconds === 300);
    expect(s1.state.timer.baseSeconds).toBe(300);

    host.send({ type: 'TIMER_CONTROL', op: 'SET_BASE', seconds: 10 });
    const s2 = await host.next('STATE', (m) => m.state.timer.baseSeconds === 60);
    expect(s2.state.timer.baseSeconds).toBe(60);

    host.send({ type: 'TIMER_CONTROL', op: 'SET_BASE', seconds: 2000 });
    const s3 = await host.next('STATE', (m) => m.state.timer.baseSeconds === 900);
    expect(s3.state.timer.baseSeconds).toBe(900);

    host.close();
  });

  it('PAUSE after expiry in GM mode yields negative remainingSeconds', async () => {
    const code = 'TIM002';
    const host = await connect(code);
    host.send({ type: 'JOIN', name: 'GM', intent: 'create' });
    await host.next('STATE');

    host.send({ type: 'TIMER_CONTROL', op: 'START', seconds: 60 });
    await host.next('STATE', (m) => m.state.timer.running);

    const stub = env.WerewolfRoom.get(env.WerewolfRoom.idFromName(code));
    await runInDurableObject(stub, (room) => {
      const r = room as unknown as { state: { timer: { endsAtMs: number | null } } };
      r.state.timer.endsAtMs = Date.now() - 5000;
    });

    await runDurableObjectAlarm(stub);

    host.send({ type: 'TIMER_CONTROL', op: 'PAUSE' });
    const paused = await host.next('STATE', (m) => !m.state.timer.running);
    expect(paused.state.timer.remainingSeconds).toBeLessThan(0);

    host.close();
  });
});
