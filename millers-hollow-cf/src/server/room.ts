import { Server, type Connection } from 'partyserver';
import { applyGmAction, createInitialRoomState } from '../shared/engine';
import { projectStateFor } from '../shared/projection';
import type { ClientMsg, RoomState, ServerMsg } from '../shared/types';
import type { Env } from './index';

interface ConnAttachment {
  playerId: string;
}

const IDLE_PURGE_MS = 6 * 60 * 60 * 1000; // 6 hours

export class WerewolfRoom extends Server<Env> {
  static options = { hibernate: true };

  private initialized = false;
  private state!: RoomState;
  private tokens = new Map<string, string>(); // reconnectToken -> playerId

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
    `);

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
    this.initialized = true;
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

  private broadcastProjected() {
    for (const conn of this.getConnections()) {
      const att = conn.deserializeAttachment() as ConnAttachment | null;
      if (!att?.playerId) continue;
      this.send(conn, { type: 'STATE', state: projectStateFor(this.state, att.playerId) });
    }
  }

  private scheduleNextAlarm() {
    if (this.state.timer.running && this.state.timer.endsAtMs) {
      this.ctx.storage.setAlarm(this.state.timer.endsAtMs);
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
    const att = conn.deserializeAttachment() as ConnAttachment | null;
    if (att?.playerId) {
      const player = this.state.players.find((p) => p.id === att.playerId);
      if (player) {
        player.connected = false;
        this.saveMeta();
        this.broadcastProjected();
      }
    }
    this.scheduleNextAlarm();
  }

  onAlarm() {
    this.ensureInit();
    const now = Date.now();

    // 1. Timer expiration
    if (this.state.timer.running && this.state.timer.endsAtMs && now >= this.state.timer.endsAtMs) {
      this.state.timer.running = false;
      this.state.timer.remainingSeconds = 0;
      this.state.timer.endsAtMs = null;
      this.saveMeta();
      this.broadcastProjected();
      this.scheduleNextAlarm();
      return;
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
      this.handleJoin(sender, msg.name, msg.reconnectToken);
      return;
    }

    const att = sender.deserializeAttachment() as ConnAttachment | null;
    if (!att?.playerId) {
      this.send(sender, { type: 'ERROR', code: 'UNAUTHENTICATED', message: 'Join room first.' });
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

    if (msg.type === 'UNDO') {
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
      const now = Date.now();
      if (msg.op === 'START') {
        const secs = Math.max(1, msg.seconds ?? (this.state.timer.remainingSeconds || 60));
        this.state.timer.remainingSeconds = secs;
        this.state.timer.running = true;
        this.state.timer.endsAtMs = now + secs * 1000;
      } else if (msg.op === 'PAUSE') {
        if (this.state.timer.running && this.state.timer.endsAtMs) {
          this.state.timer.remainingSeconds = Math.max(
            0,
            Math.ceil((this.state.timer.endsAtMs - now) / 1000)
          );
        }
        this.state.timer.running = false;
        this.state.timer.endsAtMs = null;
      } else if (msg.op === 'RESET') {
        this.state.timer.remainingSeconds = msg.seconds ?? this.state.timer.baseSeconds;
        this.state.timer.running = false;
        this.state.timer.endsAtMs = null;
      }
      this.saveMeta();
      this.scheduleNextAlarm();
      this.broadcastProjected();
      return;
    }

    if (msg.type === 'GM_ACTION') {
      const prevSnapshot = structuredClone(this.state);
      const { nextState, error } = applyGmAction(this.state, msg.action);
      if (error) {
        this.send(sender, { type: 'ERROR', code: 'INVALID_ACTION', message: error });
        return;
      }
      if (msg.action.type !== 'CONFIGURE_DECK') {
        this.pushUndo(prevSnapshot);
      }
      this.state = nextState;
      this.saveMeta();
      this.scheduleNextAlarm();
      this.broadcastProjected();
    }
  }

  private handleJoin(sender: Connection, rawName: string, reconnectToken?: string) {
    const cleanName = rawName.trim().slice(0, 18) || 'Villager';

    // 1. Reconnect existing player by token
    if (reconnectToken && this.tokens.has(reconnectToken)) {
      const existingId = this.tokens.get(reconnectToken)!;
      const existing = this.state.players.find((p) => p.id === existingId);
      if (existing) {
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
    }

    // 2. Reject brand-new joins mid-game
    if (this.state.phase !== 'LOBBY') {
      this.send(sender, {
        type: 'ERROR',
        code: 'GAME_IN_PROGRESS',
        message: 'Game already started. Reconnect from your original device.',
      });
      return;
    }

    if (this.state.players.length >= 19) {
      this.send(sender, {
        type: 'ERROR',
        code: 'ROOM_FULL',
        message: 'Room is full (max 18 players + 1 GM).',
      });
      return;
    }

    const playerId = crypto.randomUUID();
    const token = crypto.randomUUID();
    const isHost = this.state.hostId === null;
    if (isHost) this.state.hostId = playerId;

    this.state.players.push({
      id: playerId,
      name: cleanName,
      role: 'villager',
      alive: !isHost,
      isCaptain: false,
      loverId: null,
      connected: true,
      isHost,
    });
    this.tokens.set(token, playerId);

    sender.serializeAttachment({ playerId } satisfies ConnAttachment);
    this.saveMeta();
    this.send(sender, { type: 'SESSION', playerId, reconnectToken: token, isHost });
    this.broadcastProjected();
  }
}
