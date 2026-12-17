import { Server, type Connection } from 'partyserver';
import { applyHostTable, applyPlayerAction, autoAfterChange, autoTick, nextWakeAt } from '../shared/autopilot';
import { applyGmAction, createInitialRoomState, roomMode } from '../shared/engine';
import { projectStateFor, type HostExtras } from '../shared/projection';
import type { ClientMsg, GameMode, GmAction, RoomState, SeatRequest, ServerMsg } from '../shared/types';
import type { Env } from './index';

/**
 * Lives on the socket so it survives hibernation. A seated socket carries playerId;
 * a device waiting for the GM to hand it a seat mid-game carries seatRequest instead.
 */
interface ConnAttachment {
  playerId?: string;
  seatRequest?: SeatRequest;
}

const IDLE_PURGE_MS = 6 * 60 * 60 * 1000; // 6 hours
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RECOVERY_MAX_FAILS = 10;
const RECOVERY_WINDOW_MS = 10 * 60 * 1000;
const NO_GM_HOST_ACTIONS = new Set<GmAction['type']>([
  'CONFIGURE_DECK',
  'SET_TABLE_RULES',
  'SET_MODE',
  'KICK_PLAYER',
  'START_GAME',
  'BEGIN_NIGHT',
  'RESET_TO_LOBBY',
]);

function newRecoveryCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => RECOVERY_ALPHABET[b % RECOVERY_ALPHABET.length]).join('');
}

export class WerewolfRoom extends Server<Env> {
  static options = { hibernate: true };

  private initialized = false;
  private state!: RoomState;
  private tokens = new Map<string, string>(); // reconnectToken -> playerId
  /** Kept outside RoomState so undo can never roll it back to a code that was already used. */
  private recoveryCode: string | null = null;
  private recoveryFails: number[] = [];

  private ensureInit() {
    if (this.initialized) return;
    const sql = this.ctx.storage.sql;
    sql.exec(`
      CREATE TABLE IF NOT EXISTS room_meta (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        state_json TEXT NOT NULL,
        tokens_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS undo_stack (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        prev_state_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS room_secret (
        k TEXT PRIMARY KEY,
        v TEXT NOT NULL
      );
    `);
    const secret = sql.exec("SELECT v FROM room_secret WHERE k = 'gm_recovery'").toArray()[0] as
      | { v: string }
      | undefined;
    this.recoveryCode = secret?.v ?? null;

    const row = sql.exec('SELECT state_json, tokens_json FROM room_meta WHERE id = 1').toArray()[0] as
      | { state_json: string; tokens_json: string }
      | undefined;

    if (row) {
      this.state = JSON.parse(row.state_json) as RoomState;
      const entries = JSON.parse(row.tokens_json) as Array<[string, string]>;
      this.tokens = new Map(entries);
    } else {
      this.state = createInitialRoomState(this.name.toUpperCase());
      this.saveMeta();
    }
    // Rooms created before recovery codes existed get one on first load.
    if (this.state.hostId && !this.recoveryCode) this.rotateRecoveryCode();
    this.initialized = true;
  }

  private rotateRecoveryCode() {
    this.recoveryCode = newRecoveryCode();
    this.ctx.storage.sql.exec(
      "INSERT INTO room_secret (k, v) VALUES ('gm_recovery', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v",
      this.recoveryCode
    );
  }

  private saveMeta() {
    const sql = this.ctx.storage.sql;
    const countRow = sql.exec('SELECT COUNT(*) as c FROM undo_stack').toArray()[0] as { c: number } | undefined;
    this.state.undoDepth = countRow?.c ?? 0;

    sql.exec(
      `INSERT INTO room_meta (id, state_json, tokens_json, updated_at)
       VALUES (1, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         state_json = excluded.state_json,
         tokens_json = excluded.tokens_json,
         updated_at = excluded.updated_at`,
      JSON.stringify(this.state),
      JSON.stringify(Array.from(this.tokens.entries())),
      Date.now()
    );
  }

  private pushUndo(prevState: RoomState) {
    const sql = this.ctx.storage.sql;
    sql.exec('INSERT INTO undo_stack (prev_state_json) VALUES (?)', JSON.stringify(prevState));
    // Keep last 40 entries
    sql.exec(
      'DELETE FROM undo_stack WHERE seq NOT IN (SELECT seq FROM undo_stack ORDER BY seq DESC LIMIT 40)'
    );
  }

  private popUndo(): RoomState | null {
    const sql = this.ctx.storage.sql;
    const row = sql
      .exec('SELECT seq, prev_state_json FROM undo_stack ORDER BY seq DESC LIMIT 1')
      .toArray()[0] as { seq: number; prev_state_json: string } | undefined;
    if (!row) return null;
    sql.exec('DELETE FROM undo_stack WHERE seq = ?', row.seq);
    return JSON.parse(row.prev_state_json) as RoomState;
  }

  private send(conn: Connection, msg: ServerMsg) {
    conn.send(JSON.stringify(msg));
  }

  private attachmentOf(conn: Connection): ConnAttachment | null {
    return conn.deserializeAttachment() as ConnAttachment | null;
  }

  /** True while any socket other than `except` is seated as this player (a second tab counts). */
  private isPlayerOnline(playerId: string, except?: Connection) {
    for (const conn of this.getConnections()) {
      if (conn.id === except?.id) continue;
      if (this.attachmentOf(conn)?.playerId === playerId) return true;
    }
    return false;
  }

  private findSeatRequest(requestId: string) {
    for (const conn of this.getConnections()) {
      const req = this.attachmentOf(conn)?.seatRequest;
      if (req?.requestId === requestId) return { conn, req };
    }
    return null;
  }

  private pendingSeatRequests(except?: Connection): SeatRequest[] {
    const out: SeatRequest[] = [];
    for (const conn of this.getConnections()) {
      if (conn.id === except?.id) continue;
      const req = this.attachmentOf(conn)?.seatRequest;
      if (req) out.push(req);
    }
    return out;
  }

  private broadcastProjected(except?: Connection) {
    const requests = this.pendingSeatRequests(except);
    for (const conn of this.getConnections()) {
      if (conn.id === except?.id) continue;
      const att = this.attachmentOf(conn);
      if (!att?.playerId) continue;
      const extras: HostExtras | undefined =
        att.playerId === this.state.hostId
          ? { seatRequests: requests, recoveryCode: this.recoveryCode }
          : undefined;
      this.send(conn, { type: 'STATE', state: projectStateFor(this.state, att.playerId, extras) });
    }
  }

  private commitAuto(prev: RoomState, next: RoomState) {
    this.state = autoAfterChange(prev, next, Date.now());
    this.saveMeta();
    this.scheduleNextAlarm();
    this.broadcastProjected();
  }

  private scheduleNextAlarm() {
    const wake =
      roomMode(this.state) === 'NO_GM'
        ? nextWakeAt(this.state)
        : this.state.timer.running && this.state.timer.endsAtMs && this.state.timer.endsAtMs > Date.now()
          ? this.state.timer.endsAtMs
          : null;
    if (wake !== null) {
      this.ctx.storage.setAlarm(wake);
      return;
    }
    const activeConns = Array.from(this.getConnections()).length;
    if (activeConns === 0) {
      this.ctx.storage.setAlarm(Date.now() + IDLE_PURGE_MS);
    }
  }

  onConnect() {
    this.ensureInit();
  }

  onClose(conn: Connection) {
    this.ensureInit();
    const att = this.attachmentOf(conn);
    if (att?.playerId) {
      const player = this.state.players.find((p) => p.id === att.playerId);
      // Another tab of the same player may still be open.
      if (player && !this.isPlayerOnline(player.id, conn)) {
        player.connected = false;
        this.saveMeta();
        this.broadcastProjected(conn);
      }
    } else if (att?.seatRequest) {
      // The waiting device left: drop its request from the GM's list.
      this.broadcastProjected(conn);
    }
    this.scheduleNextAlarm();
  }

  onAlarm() {
    this.ensureInit();
    const now = Date.now();

    if (roomMode(this.state) === 'NO_GM') {
      const w = nextWakeAt(this.state);
      if (w !== null && w <= now) {
        const prev = this.state;
        const next = autoTick(prev, now);
        if (
          next.phase === 'DAY_DEBATE' &&
          next.timer.running &&
          next.timer.endsAtMs !== null &&
          next.timer.endsAtMs <= now
        ) {
          next.timer.running = false;
          next.timer.remainingSeconds = 0;
          next.timer.endsAtMs = null;
        }
        this.commitAuto(prev, next);
        return;
      }
      // Alarms can fire a little early. Re-arm for the real wake time, or the night would stall
      // until some unrelated message happened to reschedule it.
      if (w !== null) {
        this.ctx.storage.setAlarm(w);
        return;
      }
    } else {
      // In GM mode, the timer runs past zero into overtime without stopping on alarm expiry.
    }

    // 2. 6-hour idle room cleanup
    const activeConns = Array.from(this.getConnections()).length;
    if (activeConns === 0) {
      this.ctx.storage.deleteAll();
      this.initialized = false;
    }
  }

  onMessage(sender: Connection, rawMessage: string | ArrayBuffer) {
    this.ensureInit();
    if (typeof rawMessage !== 'string') return;

    let msg: ClientMsg;
    try {
      msg = JSON.parse(rawMessage) as ClientMsg;
    } catch {
      this.send(sender, { type: 'ERROR', code: 'BAD_JSON', message: 'Invalid JSON payload.' });
      return;
    }

    if (msg.type === 'JOIN') {
      if (msg.recoveryCode) this.recoverHost(sender, msg.recoveryCode);
      else this.handleJoin(sender, msg.name, msg.reconnectToken, msg.intent, msg.mode);
      return;
    }

    const att = sender.deserializeAttachment() as ConnAttachment | null;
    if (!att?.playerId) {
      this.send(sender, { type: 'ERROR', code: 'UNAUTHENTICATED', message: 'Join room first.' });
      return;
    }

    if (msg.type === 'PEEKED') {
      // Any seated player may report that they looked at their card; it is not a GM action.
      if (this.state.phase === 'DEAL' && (roomMode(this.state) === 'NO_GM' || att.playerId !== this.state.hostId)) {
        const peeked = this.state.peeked ?? [];
        if (!peeked.includes(att.playerId)) {
          this.state.peeked = [...peeked, att.playerId];
          this.saveMeta();
          this.broadcastProjected();
        }
      }
      return;
    }

    if (msg.type === 'PLAYER_ACTION') {
      if (roomMode(this.state) !== 'NO_GM') {
        this.send(sender, { type: 'ERROR', code: 'FORBIDDEN', message: 'This room has a Game Master.' });
        return;
      }
      const prev = this.state;
      const { nextState, error } = applyPlayerAction(prev, att.playerId, msg.action, Date.now());
      if (error) {
        this.send(sender, { type: 'ERROR', code: 'INVALID_ACTION', message: error });
        return;
      }
      this.commitAuto(prev, nextState);
      return;
    }

    // Strict GM authorization check
    if (att.playerId !== this.state.hostId) {
      this.send(sender, {
        type: 'ERROR',
        code: 'FORBIDDEN',
        message: 'Only the Game Master can perform this action.',
      });
      return;
    }

    if (msg.type === 'HOST_TABLE') {
      if (roomMode(this.state) !== 'NO_GM') {
        this.send(sender, { type: 'ERROR', code: 'FORBIDDEN', message: 'This room has a Game Master.' });
        return;
      }
      const prev = this.state;
      const { nextState, error } = applyHostTable(prev, msg.action, Date.now());
      if (error) {
        this.send(sender, { type: 'ERROR', code: 'INVALID_ACTION', message: error });
        return;
      }
      this.commitAuto(prev, nextState);
      return;
    }

    if (msg.type === 'SEAT_ASSIGN') {
      this.assignSeat(sender, msg.requestId, msg.playerId);
      return;
    }

    if (msg.type === 'SEAT_DENY') {
      const found = this.findSeatRequest(msg.requestId);
      if (found) {
        found.conn.serializeAttachment({} satisfies ConnAttachment);
        this.send(found.conn, {
          type: 'ERROR',
          code: 'SEAT_DENIED',
          message: 'The Game Master turned down this seat request.',
        });
      }
      this.broadcastProjected();
      return;
    }

    if (msg.type === 'UNDO') {
      if (roomMode(this.state) === 'NO_GM') {
        this.send(sender, { type: 'ERROR', code: 'NO_UNDO', message: 'Undo is off when everyone plays.' });
        return;
      }
      const prev = this.popUndo();
      if (!prev) {
        this.send(sender, { type: 'ERROR', code: 'NO_UNDO', message: 'Nothing to undo.' });
        return;
      }
      // Preserve live connection flags
      const connMap = new Map(this.state.players.map((p) => [p.id, p.connected]));
      prev.players = prev.players.map((p) => ({ ...p, connected: connMap.get(p.id) ?? p.connected }));
      this.state = prev;
      this.saveMeta();
      this.broadcastProjected();
      return;
    }

    if (msg.type === 'TIMER_CONTROL') {
      const prev = roomMode(this.state) === 'NO_GM' ? structuredClone(this.state) : null;
      const now = Date.now();
      if (msg.op === 'START') {
        const secs = prev
          ? Math.max(1, msg.seconds ?? (this.state.timer.remainingSeconds || 60))
          : msg.seconds !== undefined
            ? Math.max(1, msg.seconds)
            : this.state.timer.remainingSeconds;
        this.state.timer.remainingSeconds = secs;
        this.state.timer.running = true;
        this.state.timer.endsAtMs = now + secs * 1000;
      } else if (msg.op === 'PAUSE') {
        if (this.state.timer.running && this.state.timer.endsAtMs) {
          const raw = Math.ceil((this.state.timer.endsAtMs - now) / 1000);
          this.state.timer.remainingSeconds = prev ? Math.max(0, raw) : raw;
        }
        this.state.timer.running = false;
        this.state.timer.endsAtMs = null;
      } else if (msg.op === 'RESET') {
        this.state.timer.remainingSeconds = msg.seconds ?? this.state.timer.baseSeconds;
        this.state.timer.running = false;
        this.state.timer.endsAtMs = null;
      } else if (msg.op === 'SET_BASE' && !prev && typeof msg.seconds === 'number') {
        const clamped = Math.max(60, Math.min(900, Math.round(msg.seconds)));
        const dayLength = (base: number) =>
          this.state.timer.autoDecrease ? Math.max(90, base - (this.state.round - 1) * 30) : base;
        // Re-time today's debate only while it is untouched: the GM's console sends its saved length
        // on every load, and a reload must not wipe a clock that was started or paused part-way.
        const untouched =
          this.state.phase === 'DAY_DEBATE' &&
          !this.state.timer.running &&
          this.state.timer.remainingSeconds === dayLength(this.state.timer.baseSeconds);
        this.state.timer.baseSeconds = clamped;
        if (untouched) this.state.timer.remainingSeconds = dayLength(clamped);
      }
      if (prev) {
        this.commitAuto(prev, this.state);
      } else {
        this.saveMeta();
        this.scheduleNextAlarm();
        this.broadcastProjected();
      }
      return;
    }

    if (msg.type === 'GM_ACTION') {
      const inNoGm = roomMode(this.state) === 'NO_GM';
      if (inNoGm && !NO_GM_HOST_ACTIONS.has(msg.action.type)) {
        this.send(sender, {
          type: 'ERROR',
          code: 'FORBIDDEN',
          message: 'Everyone plays: the table runs itself.',
        });
        return;
      }
      // Seat them before the undo snapshot: undoing the deal must not orphan their new tokens.
      if (msg.action.type === 'START_GAME' && this.state.phase !== 'LOBBY') this.admitWaitingDevices();
      const prevSnapshot = structuredClone(this.state);
      const { nextState, error } = applyGmAction(this.state, msg.action);
      if (error) {
        this.send(sender, { type: 'ERROR', code: 'INVALID_ACTION', message: error });
        return;
      }
      if (
        !inNoGm &&
        msg.action.type !== 'CONFIGURE_DECK' &&
        msg.action.type !== 'SET_TABLE_RULES' &&
        msg.action.type !== 'SET_MODE'
      ) {
        this.pushUndo(prevSnapshot);
      }
      this.state = inNoGm ? autoAfterChange(prevSnapshot, nextState, Date.now()) : nextState;
      this.saveMeta();
      this.scheduleNextAlarm();
      // Devices that waited for a seat during the game get one as the next round opens.
      if (this.state.phase === 'LOBBY' && prevSnapshot.phase !== 'LOBBY') this.seatWaitingDevices();
      this.broadcastProjected();
    }
  }

  private seatWaitingDevices() {
    for (const conn of this.getConnections()) {
      const req = this.attachmentOf(conn)?.seatRequest;
      if (req) this.handleJoin(conn, req.name, undefined, 'join');
    }
  }

  private handleJoin(
    sender: Connection,
    rawName: string,
    reconnectToken?: string,
    intent?: 'create' | 'join',
    mode?: GameMode
  ) {
    const cleanName = rawName.trim().slice(0, 18) || 'Villager';

    // 1. Reconnect existing player by token
    if (reconnectToken && this.tokens.has(reconnectToken)) {
      const existingId = this.tokens.get(reconnectToken)!;
      const existing = this.state.players.find((p) => p.id === existingId);
      if (!existing) {
        // Tokens are only orphaned by a kick (undo puts the player back and the token works again).
        this.send(sender, {
          type: 'ERROR',
          code: 'KICKED',
          message: 'The Game Master removed you from this room.',
        });
        return;
      }
      existing.connected = true;
      sender.serializeAttachment({ playerId: existing.id } satisfies ConnAttachment);
      this.saveMeta();
      this.send(sender, {
        type: 'SESSION',
        playerId: existing.id,
        reconnectToken,
        isHost: existing.id === this.state.hostId,
      });
      this.broadcastProjected();
      return;
    }

    // 2. A room nobody has hosted only exists if someone meant to create it (not a mistyped code).
    if (this.state.hostId === null && intent === 'join') {
      this.send(sender, {
        type: 'ERROR',
        code: 'NO_ROOM',
        message: `There's no game called ${this.state.roomCode}. Check the code with your Game Master.`,
      });
      return;
    }
    if (this.state.hostId !== null && intent === 'create') {
      this.send(sender, {
        type: 'ERROR',
        code: 'ROOM_TAKEN',
        message: 'That room code is already in use. Go back and host again for a fresh code.',
      });
      return;
    }

    // 3. Mid-game, a device without a seat waits for the GM to hand it one (lost phone, new browser).
    if (this.state.phase !== 'LOBBY') {
      const prior = this.attachmentOf(sender)?.seatRequest;
      const seatRequest: SeatRequest = { requestId: prior?.requestId ?? crypto.randomUUID(), name: cleanName };
      sender.serializeAttachment({ seatRequest } satisfies ConnAttachment);
      this.send(sender, {
        type: 'ERROR',
        code: 'SEAT_REQUESTED',
        message: 'This game has already started. The Game Master can give you back your seat.',
      });
      this.broadcastProjected();
      return;
    }

    const inNoGm = roomMode(this.state) === 'NO_GM';
    const maxSeats = inNoGm ? 18 : 19;
    if (this.state.players.length >= maxSeats) {
      this.send(sender, {
        type: 'ERROR',
        code: 'ROOM_FULL',
        message: inNoGm ? 'Room is full (max 18 players).' : 'Room is full (max 18 players + 1 GM).',
      });
      return;
    }

    if (this.state.hostId === null && intent === 'create' && mode === 'NO_GM') {
      this.state.mode = 'NO_GM';
    }

    this.addPlayer(sender, cleanName);
    this.saveMeta();
    this.broadcastProjected();
  }

  /** Gives a socket a brand-new seat and tells it its token. Callers save and broadcast. */
  private addPlayer(sender: Connection, cleanName: string) {
    const playerId = crypto.randomUUID();
    const token = crypto.randomUUID();
    const isHost = this.state.hostId === null;
    if (isHost) {
      this.state.hostId = playerId;
      this.rotateRecoveryCode();
    }
    const playerIsHost = isHost && roomMode(this.state) === 'GM';

    this.state.players.push({
      id: playerId,
      name: this.uniqueName(cleanName),
      role: 'villager',
      alive: !playerIsHost,
      isCaptain: false,
      loverId: null,
      connected: true,
      isHost: playerIsHost,
    });
    this.tokens.set(token, playerId);

    sender.serializeAttachment({ playerId } satisfies ConnAttachment);
    this.send(sender, { type: 'SESSION', playerId, reconnectToken: token, isHost });
  }

  /**
   * "Play again, same group" and the mid-game restart deal without passing through the lobby,
   * so devices that waited for a seat join the table here, in time to get a card.
   */
  private admitWaitingDevices() {
    let admitted = false;
    const maxSeats = roomMode(this.state) === 'NO_GM' ? 18 : 19;
    for (const conn of this.getConnections()) {
      const req = this.attachmentOf(conn)?.seatRequest;
      if (!req || this.state.players.length >= maxSeats) continue;
      this.addPlayer(conn, req.name);
      admitted = true;
    }
    if (admitted) this.saveMeta();
  }

  /** Two "Alex"es at one table are unreadable on the GM's screen: the second becomes "Alex 2". */
  private uniqueName(name: string) {
    const taken = new Set(this.state.players.map((p) => p.name.toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    for (let n = 2; ; n++) {
      const candidate = `${name.slice(0, 15)} ${n}`;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
  }

  /** A new device proves it is the GM with the recovery code; the old device loses the host seat. */
  private recoverHost(sender: Connection, rawCode: string) {
    const now = Date.now();
    this.recoveryFails = this.recoveryFails.filter((t) => now - t < RECOVERY_WINDOW_MS);
    if (this.recoveryFails.length >= RECOVERY_MAX_FAILS) {
      this.send(sender, {
        type: 'ERROR',
        code: 'RECOVERY_FAILED',
        message: 'Too many wrong codes. Wait 10 minutes, then try again.',
      });
      return;
    }
    const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const host = this.state.players.find((p) => p.id === this.state.hostId);
    if (!host || !this.recoveryCode || code !== this.recoveryCode) {
      this.recoveryFails.push(now);
      this.send(sender, {
        type: 'ERROR',
        code: 'RECOVERY_FAILED',
        message: "That code doesn't match. Check the code saved from the GM's old device.",
      });
      return;
    }

    // Retire every other device holding the host seat.
    for (const [tok, id] of this.tokens) if (id === host.id) this.tokens.delete(tok);
    for (const conn of this.getConnections()) {
      if (conn.id !== sender.id && this.attachmentOf(conn)?.playerId === host.id) {
        conn.serializeAttachment({} satisfies ConnAttachment);
        this.send(conn, {
          type: 'ERROR',
          code: 'HOST_MOVED',
          message:
            'Your recovery code was used to move the Game Master seat to another device. If that was not you, tell the table now.',
        });
      }
    }
    const token = crypto.randomUUID();
    this.tokens.set(token, host.id);
    host.connected = true;
    this.rotateRecoveryCode(); // a code works once
    sender.serializeAttachment({ playerId: host.id } satisfies ConnAttachment);
    this.saveMeta();
    this.send(sender, { type: 'SESSION', playerId: host.id, reconnectToken: token, isHost: true });
    this.broadcastProjected();
  }

  /** GM hands an offline player's seat to a waiting device; the old device's token stops working. */
  private assignSeat(gmConn: Connection, requestId: string, playerId: string) {
    const found = this.findSeatRequest(requestId);
    if (!found) {
      this.send(gmConn, { type: 'ERROR', code: 'SEAT_GONE', message: 'That device is no longer waiting.' });
      this.broadcastProjected();
      return;
    }
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player || player.isHost) {
      this.send(gmConn, { type: 'ERROR', code: 'SEAT_INVALID', message: 'Pick one of the players.' });
      return;
    }
    if (this.isPlayerOnline(player.id)) {
      this.send(gmConn, {
        type: 'ERROR',
        code: 'SEAT_TAKEN',
        message: `${player.name} is still connected on another device.`,
      });
      return;
    }

    for (const [tok, id] of this.tokens) if (id === player.id) this.tokens.delete(tok);
    const token = crypto.randomUUID();
    this.tokens.set(token, player.id);
    player.connected = true;

    found.conn.serializeAttachment({ playerId: player.id } satisfies ConnAttachment);
    this.saveMeta();
    this.send(found.conn, { type: 'SESSION', playerId: player.id, reconnectToken: token, isHost: false });
    this.broadcastProjected();
  }
}
