import { useEffect, useRef, useState } from 'react';
import { Copy, Info, Moon, Volume2, VolumeX, WifiOff, X } from 'lucide-react';
import { translate } from '../shared/i18n';
import { AUTO_TIMINGS } from '../shared/autopilot';
import type { RoleId } from '../shared/types';
import { pendingKey, useRoom, type JoinOptions } from './hooks/useRoom';
import { useWakeLock } from './hooks/useWakeLock';
import { useT } from './lib/i18n';
import { playDawnChime, startNightAmbience, stopNightAmbience } from './lib/ambience';
import { RoleInfoDrawer } from './components/RoleInfoDrawer';
import { ShareModal } from './components/ShareModal';
import { HomeView } from './views/HomeView';
import { LobbyView } from './views/LobbyView';
import { GmConsole } from './views/GmConsole';
import { TableView, useTableNarration } from './views/TableView';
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
  const { lang, setLang, t } = useT();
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
  const [drawerDiscreet, setDrawerDiscreet] = useState(false);
  const [toast, setToast] = useState<{ text: string; error: boolean } | null>(null);
  // Only a device that just pressed Host may create a room; resumes and links always join.
  const [joinOptions, setJoinOptions] = useState<JoinOptions>({ intent: 'join' });
  const [displaySeconds, setDisplaySeconds] = useState(240);
  const [hostFace, setHostFace] = useState<'table' | 'card'>('table');

  const initialRoomFromUrl = parseRoomFromPath();
  const toastTimer = useRef<number | null>(null);
  const {
    state,
    status,
    errorMsg,
    joinError,
    clearError,
    sendGmAction,
    sendHostTable,
    sendUndo,
    sendTimerControl,
    sendSeatAssign,
    sendSeatDeny,
    recoverHost,
    sendPeeked,
    sendPlayerAction,
  } = useRoom(roomCode, playerName, joinOptions);

  const isNoGm = Boolean(state && state.mode === 'NO_GM' && state.phase !== 'LOBBY');
  const amTableHost = Boolean(isNoGm && state?.hostChores);
  // The table voice keeps reading even while the host looks at their own card.
  const tableVoice = useTableNarration(state, amTableHost);
  // The GM's phone runs the whole game: don't let it lock mid-night while they read a script.
  const gameRunning = Boolean(state) && state!.phase !== 'LOBBY' && state!.phase !== 'GAME_OVER';
  useWakeLock((Boolean(state?.isHostView) || amTableHost) && gameRunning);

  // A request for a seat arrives while the GM's thumb is on the bottom bar: buzz so it isn't missed.
  const seatRequestCount = state?.gmState?.seatRequests.length ?? state?.hostChores?.seatRequests.length ?? 0;
  const lastSeatRequests = useRef(0);
  useEffect(() => {
    if (seatRequestCount > lastSeatRequests.current && navigator.vibrate) {
      try {
        navigator.vibrate([40, 60, 40]);
      } catch {
        // Ignore vibrate errors
      }
    }
    lastSeatRequests.current = seatRequestCount;
  }, [seatRequestCount]);

  // The role guide may show a player's own role: never leave it open behind a locked phone.
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        setDrawerOpen(false);
        setHostFace('table');
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Return the host's phone from their card face to the table face on step changes at night or idle outside night.
  const tableSeq = state?.table?.seq;
  const phase = state?.phase;
  const lastSeqRef = useRef<number | undefined>(tableSeq);
  useEffect(() => {
    if (tableSeq === undefined) return;
    if (lastSeqRef.current !== tableSeq) {
      lastSeqRef.current = tableSeq;
      if (amTableHost && phase === 'NIGHT') setHostFace('table');
    }
  }, [tableSeq, phase, amTableHost]);

  useEffect(() => {
    if (!amTableHost || hostFace !== 'card' || phase === 'NIGHT' || !gameRunning) return;
    let timer = window.setTimeout(() => setHostFace('table'), AUTO_TIMINGS.hostIdleMs);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setHostFace('table'), AUTO_TIMINGS.hostIdleMs);
    };
    document.addEventListener('pointerdown', reset);
    document.addEventListener('keydown', reset);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerdown', reset);
      document.removeEventListener('keydown', reset);
    };
  }, [amTableHost, hostFace, phase, gameRunning]);

  // Sync live countdown clock against server endsAtMs
  useEffect(() => {
    if (!state) return;
    const sync = () => {
      if (state.timer.running && state.timer.endsAtMs) {
        const raw = Math.ceil((state.timer.endsAtMs - Date.now()) / 1000);
        const left = state.mode === 'NO_GM' ? Math.max(0, raw) : raw;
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
      showToast(translate(errorMsg, lang), true);
      clearError();
    }
  }, [errorMsg, clearError, lang]);

  /** Notices fade; errors stay until dismissed, because in a dim room nobody reads 3 seconds of text. */
  const showToast = (msg: string, error = false) => {
    setToast({ text: msg, error });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    if (!error) toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  };

  const leaveRoom = () => {
    window.history.pushState({}, '', '/');
    setRoomCode(null);
    setPlayerName(null);
  };

  /** The saved seat was refused, removed or abandoned: forget it so the next refresh doesn't retry it. */
  const forgetSeatAndLeave = () => {
    if (roomCode) {
      try {
        localStorage.removeItem(`mh_session_${roomCode}`);
        localStorage.removeItem(pendingKey(roomCode));
      } catch {
        // Ignore storage errors
      }
    }
    leaveRoom();
  };

  const handleEnterRoom = (code: string, name: string, options: JoinOptions) => {
    window.history.pushState({}, '', `/room/${code}`);
    setJoinOptions(options);
    setRoomCode(code);
    setPlayerName(name);
  };

  const handleCopyInvite = () => {
    if (!roomCode) return;
    const url = `${window.location.origin}/room/${roomCode}`;
    navigator.clipboard?.writeText(url).then(() => showToast(t('Copied invite link ({roomCode})', { roomCode })));
  };

  /** With no role, open the full list: the header button must never put a player's own card on screen. */
  const openRoleInfo = (roleId?: RoleId, discreet = false) => {
    if (roleId) {
      setDrawerRoleId(roleId);
      setDrawerTab('CURRENT');
    } else {
      setDrawerTab('ALL');
    }
    setDrawerDiscreet(discreet);
    setDrawerOpen(true);
  };

  const toggleAmbience = () => {
    if (ambienceOn) {
      stopNightAmbience();
      setAmbienceOn(false);
    } else if (startNightAmbience()) {
      setAmbienceOn(true);
      showToast(t('Night ambience active'));
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-ground text-ink">
      <header className="sticky top-0 z-30 bg-ground/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-3 sm:px-5 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span aria-hidden="true" className="w-9 h-9 rounded-xl bg-accent flex items-center justify-center shrink-0 shadow-glow">
              <Moon className="w-[18px] h-[18px] text-white" />
            </span>
            <span className={`font-display text-base sm:text-lg font-extrabold truncate ${roomCode ? 'hidden sm:inline' : ''}`}>
              Miller's Hollow
            </span>
            {roomCode && (
              <button
                type="button"
                onClick={handleCopyInvite}
                aria-label={t('Copy invite link for room {roomCode}', { roomCode })}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-surface hover:bg-raised text-sm font-bold tracking-wide tabular-nums text-ink transition shrink-0"
              >
                <span>{roomCode}</span>
                <Copy aria-hidden="true" className="w-3.5 h-3.5 text-muted" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'vi' : 'en')}
              aria-label={lang === 'en' ? 'Chuyển sang tiếng Việt' : 'Switch to English'}
              title={lang === 'en' ? 'Tiếng Việt' : 'English'}
              className="h-10 min-w-10 px-2.5 rounded-full bg-surface hover:bg-raised text-muted hover:text-ink flex items-center justify-center text-xs font-bold transition"
            >
              {lang === 'en' ? 'VI' : 'EN'}
            </button>
            <button
              type="button"
              onClick={toggleAmbience}
              aria-label={t('Toggle night ambience')}
              aria-pressed={ambienceOn}
              className={`h-10 min-w-10 px-2.5 rounded-full flex items-center justify-center gap-1.5 text-xs font-semibold transition ${
                ambienceOn ? 'bg-accent/20 text-accent-ink' : 'bg-surface hover:bg-raised text-muted hover:text-ink'
              }`}
            >
              {ambienceOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span className="hidden sm:inline">{ambienceOn ? t('Ambience On') : t('Ambience')}</span>
            </button>
            <button
              type="button"
              onClick={() => openRoleInfo()}
              aria-label={t('Open the role guide')}
              className="h-10 min-w-10 px-3 justify-center rounded-full bg-surface hover:bg-raised text-ink flex items-center gap-1.5 text-xs font-semibold transition"
            >
              <Info aria-hidden="true" className="w-4 h-4 text-accent-ink" />
              <span className="whitespace-nowrap">{t('Roles')}</span>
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
            onLeave={forgetSeatAndLeave}
          />
        ) : !state ? (
          <div role="status" className="max-w-sm mx-auto mt-16 text-center text-sm text-muted space-y-4">
            <p>
              {status === 'error'
                ? t("Can't reach room {roomCode}. Retrying…", { roomCode })
                : t('Connecting to room {roomCode}…', { roomCode })}
            </p>
            {status === 'error' && (
              <button
                type="button"
                onClick={leaveRoom}
                className="h-10 px-4 rounded-xl bg-surface border border-transparent hover:border-accent/50 text-xs font-medium text-ink transition"
              >
                {t('Back to start')}
              </button>
            )}
          </div>
        ) : (
          <>
            {!isNoGm && state.isHostView && state.gmState && state.gmState.seatRequests.length > 0 && (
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
                onLeave={forgetSeatAndLeave}
              />
            ) : state.phase === 'GAME_OVER' ? (
              <ChronicleView state={state} onGmAction={sendGmAction} />
            ) : amTableHost && hostFace === 'table' ? (
              <TableView
                state={state}
                displaySeconds={displaySeconds}
                onHostTable={sendHostTable}
                onGmAction={sendGmAction}
                onTimerControl={sendTimerControl}
                onShowCard={() => setHostFace('card')}
                onSeatAssign={sendSeatAssign}
                onSeatDeny={sendSeatDeny}
                narrating={tableVoice.narrating}
                onToggleNarration={tableVoice.toggleNarration}
              />
            ) : state.isHostView ? (
              <GmConsole
                state={state}
                displaySeconds={displaySeconds}
                onGmAction={sendGmAction}
                onUndo={sendUndo}
                onTimerControl={sendTimerControl}
                seatRequestCount={seatRequestCount}
              />
            ) : (
              <>
                <PlayerView
                  state={state}
                  displaySeconds={displaySeconds}
                  onExplainRole={(id) => openRoleInfo(id, true)}
                  onPeeked={sendPeeked}
                  onLeave={forgetSeatAndLeave}
                  onPlayerAction={sendPlayerAction}
                />
                {amTableHost && (
                  <button
                    type="button"
                    onClick={() => setHostFace('table')}
                    className="fixed bottom-4 right-4 z-50 h-11 px-4 rounded-full bg-surface border border-accent/50 text-sm font-semibold text-ink shadow-lift hover:bg-raised transition"
                  >
                    {t('Back to the table')}
                  </button>
                )}
              </>
            )}
            {/* Shown where the GM sets up; in play it lives behind a key button in the console. */}
            {state.isHostView && state.phase === 'LOBBY' && state.gmState?.recoveryCode && (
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
        discreet={drawerDiscreet}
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
          className="fixed top-16 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-xl bg-surface border border-danger/50 text-ink text-xs font-medium flex items-center gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
        >
          <WifiOff className="w-3.5 h-3.5 text-danger-ink" />
          {t('Connection lost. Reconnecting…')}
        </div>
      )}

      <div
        aria-live="polite"
        role="status"
        className="fixed bottom-24 sm:bottom-5 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-50 flex justify-center pointer-events-none"
      >
        {toast && (
          <div
            className={`pointer-events-auto max-w-sm w-full sm:w-auto pl-4 pr-1.5 py-1.5 rounded-2xl bg-surface border text-ink text-sm shadow-[0_8px_24px_rgba(0,0,0,0.5)] flex items-center gap-3 ${
              toast.error ? 'border-danger/60' : 'border-accent/50'
            }`}
          >
            <span className="flex-1 py-1">{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label={t('Dismiss')}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-muted hover:text-ink shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
