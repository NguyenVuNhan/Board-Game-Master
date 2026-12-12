import { useCallback, useEffect, useRef, useState } from 'react';
import PartySocket from 'partysocket';
import type { ClientMsg, GmAction, ProjectedRoomState, ServerMsg } from '../../shared/types';

interface StoredSession {
  playerId: string;
  reconnectToken: string;
  name: string;
}

function sessionKey(roomCode: string) {
  return `mh_session_${roomCode.toUpperCase()}`;
}

export function useRoom(roomCode: string | null, playerName: string | null) {
  const [state, setState] = useState<ProjectedRoomState | null>(null);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const socketRef = useRef<PartySocket | null>(null);

  useEffect(() => {
    if (!roomCode || !playerName) return;
    const normalizedRoom = roomCode.toUpperCase();
    setStatus('connecting');
    setErrorMsg(null);

    let saved: StoredSession | null = null;
    try {
      const raw = localStorage.getItem(sessionKey(normalizedRoom));
      if (raw) saved = JSON.parse(raw) as StoredSession;
    } catch {
      // Ignore storage errors
    }

    const socket = new PartySocket({
      host: window.location.host,
      party: 'werewolf-room',
      room: normalizedRoom,
    });
    socketRef.current = socket;

    socket.addEventListener('open', () => {
      setStatus('connected');
      const joinMsg: ClientMsg = {
        type: 'JOIN',
        name: playerName,
        reconnectToken: saved?.reconnectToken,
      };
      socket.send(JSON.stringify(joinMsg));
    });

    socket.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as ServerMsg;
        if (msg.type === 'SESSION') {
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
          setState(msg.state);
          setErrorMsg(null);
        } else if (msg.type === 'ERROR') {
          setErrorMsg(msg.message);
        }
      } catch {
        // Ignore malformed server message
      }
    });

    socket.addEventListener('error', () => {
      setStatus('error');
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

  const sendGmAction = useCallback(
    (action: GmAction) => send({ type: 'GM_ACTION', action }),
    [send]
  );

  const sendUndo = useCallback(() => send({ type: 'UNDO' }), [send]);

  const sendTimerControl = useCallback(
    (op: 'START' | 'PAUSE' | 'RESET', seconds?: number) =>
      send({ type: 'TIMER_CONTROL', op, seconds }),
    [send]
  );

  return { state, status, errorMsg, clearError: () => setErrorMsg(null), sendGmAction, sendUndo, sendTimerControl };
}
