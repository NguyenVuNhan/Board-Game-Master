import { useCallback, useEffect, useRef, useState } from 'react';
import PartySocket from 'partysocket';
import type { ClientMsg, GameMode, GmAction, HostTableAction, PlayerAction, ProjectedRoomState, ServerMsg } from '../../shared/types';

interface StoredSession {
  playerId: string;
  reconnectToken: string;
  name: string;
}

function sessionKey(roomCode: string) {
  return `mh_session_${roomCode.toUpperCase()}`;
}

/** A device waiting for the GM to hand it a seat remembers its name, so a refresh keeps it in line. */
export function pendingKey(roomCode: string) {
  return `mh_pending_${roomCode.toUpperCase()}`;
}

export interface JoinRefusalInfo {
  code: string;
  message: string;
  /** A failed recovery-code attempt, shown on the waiting screen without leaving it. */
  detail?: string;
}

export interface JoinOptions {
  /** 'create' only when this device just pressed Host; everything else joins an existing room. */
  intent: 'create' | 'join';
  /** Set when creating a room: classic GM console or autopilot NO_GM. */
  mode?: GameMode;
  /** Set when the GM reclaims their seat from the home screen. */
  recoveryCode?: string;
}

export function useRoom(roomCode: string | null, playerName: string | null, options: JoinOptions) {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const [state, setState] = useState<ProjectedRoomState | null>(null);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  /** A server refusal before this socket ever received a room state (seat request pending, kicked, room full). */
  const [joinError, setJoinError] = useState<JoinRefusalInfo | null>(null);
  const hasStateRef = useRef(false);
  const socketRef = useRef<PartySocket | null>(null);

  useEffect(() => {
    if (!roomCode || !playerName) return;
    const normalizedRoom = roomCode.toUpperCase();
    setStatus('connecting');
    setErrorMsg(null);
    setJoinError(null);
    setState(null);
    hasStateRef.current = false;

    // Read on every (re)open: a player who joined fresh gets their token from SESSION,
    // and must present it when PartySocket reconnects, or the server seats a duplicate.
    const readSaved = (): StoredSession | null => {
      try {
        const raw = localStorage.getItem(sessionKey(normalizedRoom));
        return raw ? (JSON.parse(raw) as StoredSession) : null;
      } catch {
        return null;
      }
    };

    const socket = new PartySocket({
      host: window.location.host,
      party: 'werewolf-room',
      room: normalizedRoom,
    });
    socketRef.current = socket;

    socket.addEventListener('open', () => {
      setStatus('connected');
      const saved = readSaved();
      const { intent, recoveryCode, mode } = optionsRef.current;
      // A saved seat always wins; a recovery code is only spent when there is nothing to resume.
      const joinMsg: ClientMsg = saved
        ? { type: 'JOIN', name: playerName, reconnectToken: saved.reconnectToken, intent: 'join' }
        : recoveryCode
          ? { type: 'JOIN', name: playerName, recoveryCode }
          : intent === 'create'
            ? { type: 'JOIN', name: playerName, intent, mode }
            : { type: 'JOIN', name: playerName, intent };
      socket.send(JSON.stringify(joinMsg));
    });

    socket.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as ServerMsg;
        if (msg.type === 'SESSION') {
          // The GM may hand a waiting device its seat: leave the waiting screen.
          setJoinError(null);
          try {
            localStorage.removeItem(pendingKey(normalizedRoom));
          } catch {
            // Ignore storage errors
          }
          try {
            localStorage.setItem(
              sessionKey(normalizedRoom),
              JSON.stringify({
                playerId: msg.playerId,
                reconnectToken: msg.reconnectToken,
                name: playerName,
              } satisfies StoredSession)
            );
          } catch {
            // Ignore storage errors
          }
        } else if (msg.type === 'STATE') {
          hasStateRef.current = true;
          setState(msg.state);
          setErrorMsg(null);
        } else if (msg.type === 'ERROR') {
          if (msg.code === 'HOST_MOVED') {
            // This device no longer holds the GM seat: drop the stale console.
            hasStateRef.current = false;
            setState(null);
            try {
              localStorage.removeItem(sessionKey(normalizedRoom));
            } catch {
              // Ignore storage errors
            }
            setJoinError({ code: msg.code, message: msg.message });
          } else if (msg.code === 'RECOVERY_FAILED') {
            // On the waiting screen the error sits under the code field; anywhere else it is the screen.
            setJoinError((prev) =>
              prev?.code === 'SEAT_REQUESTED'
                ? { ...prev, detail: msg.message }
                : { code: 'RECOVERY_FAILED', message: msg.message }
            );
          } else if (hasStateRef.current) {
            setErrorMsg(msg.message);
          } else {
            if (msg.code === 'SEAT_REQUESTED') {
              try {
                localStorage.setItem(pendingKey(normalizedRoom), playerName);
              } catch {
                // Ignore storage errors
              }
            }
            setJoinError({ code: msg.code, message: msg.message });
          }
        }
      } catch {
        // Ignore malformed server message
      }
    });

    socket.addEventListener('close', () => {
      // PartySocket retries on its own; surface the gap so players know actions are paused.
      setStatus(hasStateRef.current ? 'reconnecting' : 'error');
    });

    socket.addEventListener('error', () => {
      setStatus(hasStateRef.current ? 'reconnecting' : 'error');
    });

    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, [roomCode, playerName]);

  const send = useCallback((msg: ClientMsg) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const sendGmAction = useCallback((action: GmAction) => send({ type: 'GM_ACTION', action }), [send]);

  // ClientMsg gains PLAYER_ACTION / HOST_TABLE in the server task.
  const sendPlayerAction = useCallback(
    (action: PlayerAction) => send({ type: 'PLAYER_ACTION', action } as unknown as ClientMsg),
    [send]
  );

  // ClientMsg gains PLAYER_ACTION / HOST_TABLE in the server task.
  const sendHostTable = useCallback(
    (action: HostTableAction) => send({ type: 'HOST_TABLE', action } as unknown as ClientMsg),
    [send]
  );

  const sendUndo = useCallback(() => send({ type: 'UNDO' }), [send]);

  /** Claim the GM seat from this device with the recovery code saved from the old one. */
  const recoverHost = useCallback(
    (code: string) => send({ type: 'JOIN', name: playerName ?? 'Game Master', recoveryCode: code }),
    [send, playerName]
  );

  const sendPeeked = useCallback(() => send({ type: 'PEEKED' }), [send]);

  const sendSeatAssign = useCallback(
    (requestId: string, playerId: string) => send({ type: 'SEAT_ASSIGN', requestId, playerId }),
    [send]
  );
  const sendSeatDeny = useCallback((requestId: string) => send({ type: 'SEAT_DENY', requestId }), [send]);

  const sendTimerControl = useCallback(
    (op: 'START' | 'PAUSE' | 'RESET', seconds?: number) => send({ type: 'TIMER_CONTROL', op, seconds }),
    [send]
  );

  return {
    state,
    status,
    errorMsg,
    joinError,
    clearError: () => setErrorMsg(null),
    sendGmAction,
    sendPlayerAction,
    sendHostTable,
    sendUndo,
    sendTimerControl,
    sendSeatAssign,
    sendSeatDeny,
    recoverHost,
    sendPeeked,
  };
}
