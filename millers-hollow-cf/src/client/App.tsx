import { useEffect, useRef, useState } from 'react';
import { Copy, Info, Moon, Volume2, VolumeX, WifiOff } from 'lucide-react';
import type { RoleId } from '../shared/types';
import { pendingKey, useRoom } from './hooks/useRoom';
import { playDawnChime, startNightAmbience, stopNightAmbience } from './lib/ambience';
import { RoleInfoDrawer } from './components/RoleInfoDrawer';
import { ShareModal } from './components/ShareModal';
import { HomeView } from './views/HomeView';
import { LobbyView } from './views/LobbyView';
import { GmConsole } from './views/GmConsole';
import { PlayerView } from './views/PlayerView';
import { ChronicleView } from './views/ChronicleView';
import { JoinRefusal } from './components/JoinRefusal';
import { SeatRequests } from './components/SeatRequests';
import { GmRecoveryCode } from './components/GmRecoveryCode';

function parseRoomFromPath(): string {
  const match = window.location.pathname.match(/^\/room\/([A-Za-z0-9-]+)$/);
  return match ? match[1].toUpperCase() : '';
}

/**
 * A refresh on /room/<CODE> resumes the seat saved by useRoom, so the GM keeps host rights,
 * or puts a device that was waiting for a seat straight back in line.
 */
function savedNameFor(roomCode: string): string | null {
  if (!roomCode) return null;
  try {
    const raw = localStorage.getItem(`mh_session_${roomCode}`);
    const saved = raw ? (JSON.parse(raw) as { name?: string; reconnectToken?: string }) : null;
    if (saved?.reconnectToken && saved.name) return saved.name;
    return localStorage.getItem(pendingKey(roomCode));
  } catch {
    return null;
  }
}

export default function App() {
  const [roomCode, setRoomCode] = useState<string | null>(() => {
    const code = parseRoomFromPath();
    return savedNameFor(code) ? code : null;
  });
  const [playerName, setPlayerName] = useState<string | null>(() => savedNameFor(parseRoomFromPath()));
  const [ambienceOn, setAmbienceOn] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'CURRENT' | 'ALL'>('ALL');
  const [drawerRoleId, setDrawerRoleId] = useState<RoleId>('werewolf');
  const [toast, setToast] = useState<string | null>(null);
  const [displaySeconds, setDisplaySeconds] = useState(240);

  const initialRoomFromUrl = parseRoomFromPath();
  const toastTimer = useRef<number | null>(null);
  const {
    state,
    status,
    errorMsg,
    joinError,
    clearError,
    sendGmAction,
    sendUndo,
    sendTimerControl,
    sendSeatAssign,
    sendSeatDeny,
    recoverHost,
  } = useRoom(
    roomCode,
    playerName
  );

  // Sync live countdown clock against server endsAtMs
  useEffect(() => {
    if (!state) return;
    const sync = () => {
      if (state.timer.running && state.timer.endsAtMs) {
        const left = Math.max(0, Math.ceil((state.timer.endsAtMs - Date.now()) / 1000));
        setDisplaySeconds(left);
      } else {
        setDisplaySeconds(state.timer.remainingSeconds);
      }
    };
    sync();
    if (!state.timer.running) return;
    const id = window.setInterval(sync, 500);
    return () => window.clearInterval(id);
  }, [state]);

  // Play gentle dawn chime when transitioning into Day
  useEffect(() => {
    if (state?.phase === 'DAY_DEBATE') playDawnChime();
  }, [state?.phase]);

  useEffect(() => {
    if (errorMsg) {
      showToast(errorMsg);
      clearError();
    }
  }, [errorMsg, clearError]);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  };

  const leaveRoom = () => {
    window.history.pushState({}, '', '/');
    setRoomCode(null);
    setPlayerName(null);
  };

  const handleEnterRoom = (code: string, name: string) => {
    window.history.pushState({}, '', `/room/${code}`);
    setRoomCode(code);
    setPlayerName(name);
  };

  const handleCopyInvite = () => {
    if (!roomCode) return;
    const url = `${window.location.origin}/room/${roomCode}`;
    navigator.clipboard?.writeText(url).then(() => showToast(`Copied invite link (${roomCode})`));
  };

  const openRoleInfo = (roleId?: RoleId) => {
    if (roleId) {
      setDrawerRoleId(roleId);
      setDrawerTab('CURRENT');
    } else if (state?.playerView?.me?.role && state.phase !== 'LOBBY') {
      setDrawerRoleId(state.playerView.me.role);
      setDrawerTab('CURRENT');
    } else {
      setDrawerTab('ALL');
    }
    setDrawerOpen(true);
  };

  const toggleAmbience = () => {
    if (ambienceOn) {
      stopNightAmbience();
      setAmbienceOn(false);
    } else if (startNightAmbience()) {
      setAmbienceOn(true);
      showToast('Night ambience active');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-obsidian text-parchment">
      <header className="sticky top-0 z-30 bg-obsidian border-b border-hairline">
        <div className="max-w-5xl mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-slateink border border-amberlamp/40 flex items-center justify-center shrink-0">
              <Moon className="w-4 h-4 text-amberlamp" />
            </div>
            <span className="font-serif text-base sm:text-lg font-semibold truncate">
              Miller's Hollow
            </span>
            {roomCode && (
              <button
                type="button"
                onClick={handleCopyInvite}
                aria-label={`Copy invite link for room ${roomCode}`}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md bg-slateink border border-hairline hover:border-amberlamp/50 text-xs font-mono text-ash hover:text-parchment transition shrink-0"
              >
                <span>{roomCode}</span>
                <Copy className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleAmbience}
              aria-label="Toggle night ambience"
              aria-pressed={ambienceOn}
              className={`h-10 min-w-10 px-2.5 rounded-lg bg-slateink border flex items-center justify-center gap-1.5 text-xs font-medium transition ${
                ambienceOn
                  ? 'border-amberlamp/60 text-amberlamp'
                  : 'border-hairline text-ash hover:text-parchment'
              }`}
            >
              {ambienceOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span className="hidden sm:inline">{ambienceOn ? 'Ambience On' : 'Ambience'}</span>
            </button>
            <button
              type="button"
              onClick={() => openRoleInfo()}
              aria-label="Open Role Grimoire"
              className="h-10 min-w-10 px-2.5 justify-center rounded-lg bg-slateink border border-amberlamp/40 hover:bg-amberlamp/15 text-amberlamp flex items-center gap-1.5 text-xs font-medium transition"
            >
              <Info className="w-4 h-4" />
              <span className="hidden sm:inline">Roles</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-5 py-5 pb-16">
        {!roomCode || !playerName ? (
          <HomeView initialRoomCode={initialRoomFromUrl} onEnterRoom={handleEnterRoom} />
        ) : joinError ? (
          <JoinRefusal
            roomCode={roomCode}
            code={joinError.code}
            message={joinError.message}
            detail={joinError.detail}
            onRecover={recoverHost}
            onLeave={() => {
              // The saved seat was refused or abandoned; forget it so the next refresh doesn't retry it.
              try {
                localStorage.removeItem(`mh_session_${roomCode}`);
                localStorage.removeItem(pendingKey(roomCode));
              } catch {
                // Ignore storage errors
              }
              leaveRoom();
            }}
          />
        ) : !state ? (
          <div role="status" className="max-w-sm mx-auto mt-16 text-center text-sm text-ash space-y-4">
            <p>
              {status === 'error'
                ? `Can't reach room ${roomCode}. Retrying…`
                : `Connecting to room ${roomCode}…`}
            </p>
            {status === 'error' && (
              <button
                type="button"
                onClick={leaveRoom}
                className="h-10 px-4 rounded-lg bg-slateink border border-hairline hover:border-amberlamp/50 text-xs font-medium text-parchment transition"
              >
                Back to start
              </button>
            )}
          </div>
        ) : (
          <>
            {state.isHostView && state.gmState && state.gmState.seatRequests.length > 0 && (
              <SeatRequests
                requests={state.gmState.seatRequests}
                players={state.gmState.players}
                onAssign={sendSeatAssign}
                onDeny={sendSeatDeny}
              />
            )}
            {state.phase === 'LOBBY' ? (
              <LobbyView
                state={state}
                onGmAction={sendGmAction}
                onOpenShare={() => setShareOpen(true)}
                onInspectRole={(id) => openRoleInfo(id)}
              />
            ) : state.phase === 'GAME_OVER' ? (
              <ChronicleView state={state} onGmAction={sendGmAction} />
            ) : state.isHostView ? (
              <GmConsole
                state={state}
                displaySeconds={displaySeconds}
                onGmAction={sendGmAction}
                onUndo={sendUndo}
                onTimerControl={sendTimerControl}
              />
            ) : (
              <PlayerView
                state={state}
                displaySeconds={displaySeconds}
                onExplainRole={(id) => openRoleInfo(id)}
              />
            )}
            {state.isHostView && state.gmState?.recoveryCode && (
              <GmRecoveryCode code={state.gmState.recoveryCode} />
            )}
          </>
        )}
      </main>

      <RoleInfoDrawer
        open={drawerOpen}
        tab={drawerTab}
        selectedRoleId={drawerRoleId}
        onSelectRole={setDrawerRoleId}
        onChangeTab={setDrawerTab}
        onClose={() => setDrawerOpen(false)}
      />

      {roomCode && (
        <ShareModal
          open={shareOpen}
          roomCode={roomCode}
          onCopy={handleCopyInvite}
          onClose={() => setShareOpen(false)}
        />
      )}

      {state && status === 'reconnecting' && (
        <div
          role="status"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-lg bg-slateink border border-crimson/50 text-parchment text-xs font-medium flex items-center gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
        >
          <WifiOff className="w-3.5 h-3.5 text-crimson-ink" />
          Connection lost. Reconnecting…
        </div>
      )}

      <div aria-live="polite" role="status" className="fixed bottom-24 sm:bottom-5 left-1/2 -translate-x-1/2 z-50">
        {toast && (
          <div className="px-4 py-2.5 rounded-xl bg-slateink border border-amberlamp/50 text-parchment text-xs font-medium shadow-[0_8px_24px_rgba(0,0,0,0.5)] whitespace-nowrap">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}
