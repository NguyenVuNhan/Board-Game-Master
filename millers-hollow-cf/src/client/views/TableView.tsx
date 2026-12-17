import { useEffect, useRef, useState } from 'react';
import { Eye, Moon, Pause, Play, Skull, Timer, Volume2, VolumeX, Vote } from 'lucide-react';
import { tableRule } from '../../shared/tableRules';
import type { GmAction, HostTableAction, NightStep, Player, ProjectedRoomState } from '../../shared/types';
import { SeatRequests } from '../components/SeatRequests';
import { useT } from '../lib/i18n';
import {
  canNarrate,
  hasRecordedVoice,
  hasVoiceFor,
  narrate,
  NARRATE_KEY,
  onVoicesChanged,
  preloadVoice,
  stopNarration,
  unlockAudio,
} from '../lib/narrator';
import { tableScript } from '../lib/nightScript';

export interface TableViewProps {
  state: ProjectedRoomState;
  displaySeconds: number;
  onHostTable: (a: HostTableAction) => void;
  onGmAction: (a: GmAction) => void;
  onTimerControl: (op: 'START' | 'PAUSE' | 'RESET', seconds?: number) => void;
  onShowCard: () => void;
  onSeatAssign: (requestId: string, playerId: string) => void;
  onSeatDeny: (requestId: string) => void;
  narrating: boolean;
  onToggleNarration: () => void;
}

function formatClock(totalSec: number) {
  const neg = totalSec < 0;
  const abs = Math.abs(totalSec);
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  return `${neg ? '\u2212' : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function readNarratePref(): boolean {
  if (!canNarrate()) return false;
  try {
    return localStorage.getItem(NARRATE_KEY) === '1';
  } catch {
    return false;
  }
}

export function TableView({
  state,
  displaySeconds,
  onHostTable,
  onGmAction,
  onTimerControl,
  onShowCard,
  onSeatAssign,
  onSeatDeny,
  narrating,
  onToggleNarration,
}: TableViewProps) {
  const { t, tm, role, lang } = useT();
  const [hasVoice, setHasVoice] = useState<boolean | null>(() => hasVoiceFor(lang));
  useEffect(() => {
    setHasVoice(hasVoiceFor(lang));
    return onVoicesChanged(() => setHasVoice(hasVoiceFor(lang)));
  }, [lang]);
  const table = state.table;
  const dawnLines = state.dawnMsgs?.length > 0 ? state.dawnMsgs.map(tm) : state.dawnSummary;
  const roster = state.playerView?.roster ?? [];
  const seatRequests = state.hostChores?.seatRequests ?? [];
  const noWolfKillTonight = state.round === 1 && tableRule(state, 'noWolfKillNight1');
  const fromVote = state.chainOrigin === 'DAY';

  const phaseLabel =
    state.phase === 'DEAL'
      ? t('Deal')
      : state.phase === 'NIGHT'
        ? t('Night {round}', { round: state.round })
        : state.phase === 'DAWN_RESOLVE'
          ? fromVote
            ? t('Day {round}', { round: state.round })
            : t('Dawn {round}', { round: state.round })
          : t('Day {round}', { round: state.round });

  const currentScript =
    state.phase === 'NIGHT' && table?.step
      ? tableScript(table.step, t, role, noWolfKillTonight).script
      : null;

  return (
    <div className="max-w-xl mx-auto space-y-5">
      {seatRequests.length > 0 && (
        <SeatRequests
          requests={seatRequests}
          players={roster as unknown as Player[]}
          onAssign={onSeatAssign}
          onDeny={onSeatDeny}
        />
      )}

      <div className="flex items-center justify-between gap-2 px-1">
        <span
          aria-live="polite"
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface text-xs font-bold text-ink"
        >
          {state.phase === 'NIGHT' && <Moon aria-hidden="true" className="w-3.5 h-3.5 text-accent-ink" />}
          {phaseLabel}
        </span>

        {canNarrate() && (
          <button
            type="button"
            aria-pressed={narrating}
            onClick={onToggleNarration}
            className={`h-10 px-3 rounded-full text-sm font-medium flex items-center gap-1.5 transition shrink-0 ${
              narrating ? 'bg-accent/20 text-accent-ink' : 'bg-surface text-muted hover:text-ink hover:bg-raised'
            }`}
          >
            {narrating ? (
              <Volume2 aria-hidden="true" className="w-4 h-4" />
            ) : (
              <VolumeX aria-hidden="true" className="w-4 h-4" />
            )}
            <span>{t('Narrate')}</span>
          </button>
        )}
      </div>

      {canNarrate() && lang === 'vi' && hasVoice === false && !hasRecordedVoice('vi') && (
        <p className="text-xs text-muted px-1 text-right">
          {t(
            "This device has no Vietnamese voice. Add one in your phone or computer's speech settings (Text-to-speech), then reload."
          )}
        </p>
      )}

      {state.phase === 'DEAL' && (
        <section className="bg-surface rounded-3xl p-6 text-center space-y-5">
          <p className="font-display text-xl font-bold text-ink tabular-nums">
            {t('{count} of {total} have looked at their card', {
              count: state.peekedIds.length,
              total: roster.length,
            })}
          </p>
          <button
            type="button"
            onClick={() => onGmAction({ type: 'BEGIN_NIGHT' })}
            className="w-full h-14 px-5 rounded-2xl bg-accent text-white font-bold text-base shadow-glow hover:brightness-110 transition"
          >
            {t('Start night 1')}
          </button>
        </section>
      )}

      {state.phase === 'NIGHT' && (
        <section className="bg-surface rounded-3xl px-5 py-8 text-center space-y-6">
          <p aria-live="polite" className="font-display text-2xl sm:text-3xl font-extrabold text-ink leading-snug">
            {currentScript}
          </p>
          <div aria-hidden="true" className="flex items-center justify-center gap-2.5">
            {[0, 1, 2, 3, 4].map((dot) => (
              <span
                key={dot}
                className="w-2 h-2 rounded-full bg-accent-ink/40 motion-safe:animate-pulse"
              />
            ))}
          </div>
        </section>
      )}

      {(state.phase === 'DAWN_RESOLVE' || state.phase === 'DAY_DEBATE') && (
        <div className="space-y-4">
          {(state.phase === 'DAY_DEBATE' || !fromVote) && (
            <section className="bg-surface rounded-3xl p-5 space-y-2">
              <h2 className="font-display text-base font-bold text-ink">{t('Last night')}</h2>
              {dawnLines.length > 0 ? (
                <ul className="space-y-1.5">
                  {dawnLines.map((line, i) => (
                    <li key={i} className="text-sm text-danger-ink font-medium flex items-center gap-2">
                      <Skull aria-hidden="true" className="w-4 h-4 shrink-0" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-good-ink font-medium">{t('A peaceful night. Nobody died.')}</p>
              )}
            </section>
          )}

          {table?.resolving && (
            <section role="status" className="bg-surface border border-accent/40 rounded-3xl p-4 text-center">
              <p className="text-sm font-semibold text-accent-ink">
                {t('Waiting for {name}…', { name: table.resolving.name })}
              </p>
            </section>
          )}

          {table && table.lastWordsNames.length > 0 && (
            <section className="bg-surface rounded-3xl p-4 space-y-1">
              {table.lastWordsNames.map((name) => (
                <p key={name} className="text-sm text-ink font-medium">
                  {t('{name} may say their last words.', { name })}
                </p>
              ))}
            </section>
          )}

          {state.phase === 'DAY_DEBATE' && (
            <section className="bg-surface rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Timer aria-hidden="true" className="w-5 h-5 text-accent-ink" />
                  <span
                    role="timer"
                    aria-label={t('Debate timer')}
                    className={`font-display text-4xl font-extrabold tabular-nums ${
                      displaySeconds < 0 ? 'text-danger-ink' : 'text-ink'
                    }`}
                  >
                    {formatClock(displaySeconds)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onTimerControl(state.timer.running ? 'PAUSE' : 'START')}
                  className="h-10 px-4 rounded-full bg-raised hover:bg-line text-sm font-semibold text-ink inline-flex items-center gap-1.5 transition"
                >
                  {state.timer.running ? (
                    <>
                      <Pause aria-hidden="true" className="w-4 h-4 text-accent-ink" />
                      <span>{t('Pause')}</span>
                    </>
                  ) : (
                    <>
                      <Play aria-hidden="true" className="w-4 h-4 text-accent-ink" />
                      <span>{t('Resume')}</span>
                    </>
                  )}
                </button>
              </div>

              {table?.vote ? (
                <div className="space-y-3 pt-2 border-t border-line">
                  <p className="text-sm font-medium text-muted text-center tabular-nums">
                    {t('{cast} of {needed} have voted', {
                      cast: table.vote.cast,
                      needed: table.vote.needed,
                    })}
                  </p>
                  <button
                    type="button"
                    onClick={() => onHostTable({ type: 'CLOSE_VOTE' })}
                    className="w-full h-14 px-5 rounded-2xl bg-accent text-white font-bold text-base shadow-glow hover:brightness-110 transition flex items-center justify-center gap-2"
                  >
                    <Vote aria-hidden="true" className="w-5 h-5" />
                    <span>{t('Close the vote')}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onHostTable({ type: 'OPEN_VOTE' })}
                  className="w-full h-14 px-5 rounded-2xl bg-accent text-white font-bold text-base shadow-glow hover:brightness-110 transition flex items-center justify-center gap-2"
                >
                  <Vote aria-hidden="true" className="w-5 h-5" />
                  <span>{t('Vote now')}</span>
                </button>
              )}
            </section>
          )}

          {table?.lastVote && (
            <section className="bg-surface rounded-3xl p-5 space-y-2.5">
              <h2 className="font-display text-sm font-bold text-ink">{t('Last vote')}</h2>
              <ul className="space-y-1.5 text-sm">
                {table.lastVote.ballots.map((b, i) => (
                  <li key={i} className="flex items-center justify-between gap-3">
                    <span className="text-ink font-medium">{b.voter}</span>
                    <span className="text-muted">{b.target ?? t('spare everyone')}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={onShowCard}
        className="w-full h-12 px-5 rounded-2xl bg-surface hover:bg-raised text-ink font-semibold text-sm transition flex items-center justify-center gap-2"
      >
        <Eye aria-hidden="true" className="w-4 h-4 text-accent-ink" />
        <span>{t('My card')}</span>
      </button>
    </div>
  );
}

/**
 * The table voice. It lives in App, not in TableView, so it keeps speaking while the host
 * looks at their own card: the next call must be read even though the table face is hidden.
 */
export function useTableNarration(state: ProjectedRoomState | null, active: boolean) {
  const { t, tm, role, lang } = useT();
  const table = state?.table;
  const round = state?.round ?? 0;
  const phase = state?.phase ?? 'LOBBY';
  const noWolfKillTonight = state ? round === 1 && tableRule(state, 'noWolfKillNight1') : false;
  const fromVote = state?.chainOrigin === 'DAY';
  const dawnLines = state ? (state.dawnMsgs?.length > 0 ? state.dawnMsgs.map(tm) : state.dawnSummary) : [];

  const [narrating, setNarrating] = useState(readNarratePref);


  const speakKey =
    phase === 'NIGHT' && table
      ? `night-${round}-${table.seq}`
      : phase === 'DAY_DEBATE' || (phase === 'DAWN_RESOLVE' && !fromVote)
        ? `day-${round}`
        : null;

  const spokenKey = useRef<string | null>(speakKey);
  const prevNightStep = useRef<{ round: number; step: NightStep | null }>({
    round: round,
    step: phase === 'NIGHT' ? (table?.step ?? null) : null,
  });

  const lastVoteKey = table?.lastVote ? JSON.stringify(table.lastVote) : null;
  const spokenVoteKey = useRef<string | null>(lastVoteKey);

  const linesForSpeech = (withCloser: boolean): string[] => {
    if (phase === 'NIGHT' && table?.step) {
      const { script } = tableScript(table.step, t, role, noWolfKillTonight);
      const isFirstStepOfNight =
        prevNightStep.current.round !== round || prevNightStep.current.step === null;
      if (isFirstStepOfNight) {
        return [t("Night falls on Miller's Hollow. Everyone, close your eyes."), script];
      }
      if (withCloser && prevNightStep.current.step) {
        const { closer } = tableScript(prevNightStep.current.step, t, role, noWolfKillTonight);
        return [closer, script];
      }
      return [script];
    }
    if (phase === 'DAY_DEBATE' || (phase === 'DAWN_RESOLVE' && !fromVote)) {
      const lines: string[] = [];
      if (withCloser && prevNightStep.current.step) {
        lines.push(tableScript(prevNightStep.current.step, t, role, noWolfKillTonight).closer);
      }
      lines.push(t('Village, wake up.'));
      if (dawnLines.length > 0) {
        lines.push(...dawnLines);
      }
      return lines;
    }
    return [];
  };

  useEffect(() => {
    if (!active) return;
    if (spokenKey.current === speakKey) return;
    spokenKey.current = speakKey;

    const lines = speakKey ? linesForSpeech(true) : [];
    if (phase === 'NIGHT' && table?.step) {
      prevNightStep.current = { round: round, step: table.step };
    } else if (phase === 'DAY_DEBATE' || phase === 'DAWN_RESOLVE') {
      prevNightStep.current = { round: round, step: null };
    }

    if (narrating && lines.length > 0) {
      narrate(lines, lang);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speakKey, narrating]);

  useEffect(() => {
    if (!active) return;
    if (!lastVoteKey || spokenVoteKey.current === lastVoteKey) return;
    spokenVoteKey.current = lastVoteKey;
    if (narrating) {
      narrate([t('The vote is in.')], lang);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastVoteKey, narrating]);


  const toggleNarration = () => {
    const next = !narrating;
    setNarrating(next);
    try {
      localStorage.setItem(NARRATE_KEY, next ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
    if (next) {
      unlockAudio();
      const lines = linesForSpeech(false);
      narrate(lines.length > 0 ? lines : [t('Narration is on.')], lang);
    } else {
      stopNarration();
    }
  };

  useEffect(() => {
    if (active && narrating) preloadVoice(lang);
  }, [active, narrating, lang]);


  useEffect(() => {
    if (!active) stopNarration();
  }, [active]);

  return { narrating, toggleNarration };
}
