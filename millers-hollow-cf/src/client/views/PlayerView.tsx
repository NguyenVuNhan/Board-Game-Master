import { useEffect, useState } from 'react';
import { Crosshair, Crown, Heart, Moon, PawPrint, Skull, Timer, Users } from 'lucide-react';
import { hasOwnPower } from '../../shared/engine';
import { WOLF_ROLES } from '../../shared/roles';
import { tableRule } from '../../shared/tableRules';
import type { PlayerAction, ProjectedRoomState, RoleId } from '../../shared/types';
import { ChainPicker } from '../components/ChainPicker';
import { DayBallot } from '../components/DayBallot';
import { HoldRevealCard } from '../components/HoldRevealCard';
import { NightTurn } from '../components/NightTurn';
import { useT } from '../lib/i18n';

interface PlayerViewProps {
  state: ProjectedRoomState;
  displaySeconds: number;
  onExplainRole: (roleId: RoleId) => void;
  onPeeked: () => void;
  /** A player with no seat in this game leaves for the home page. */
  onLeave: () => void;
  onPlayerAction?: (a: PlayerAction) => void;
}

function formatClock(totalSec: number) {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function PlayerView({
  state,
  displaySeconds,
  onExplainRole,
  onPeeked,
  onLeave,
  onPlayerAction,
}: PlayerViewProps) {
  const { t, tm, role } = useT();
  const [cardAtNight, setCardAtNight] = useState(false);
  const [judgePressed, setJudgePressed] = useState(false);
  const [confirmSelfDestruct, setConfirmSelfDestruct] = useState(false);

  useEffect(() => {
    setJudgePressed(false);
    setConfirmSelfDestruct(false);
  }, [state.phase, state.round]);

  const pv = state.playerView!;
  const me = pv.me;
  if (!me) {
    return (
      <div
        role="alert"
        className="max-w-sm mx-auto mt-16 bg-surface border border-danger/50 rounded-3xl p-6 text-center text-sm text-ink space-y-4"
      >
        <p>{t("You're not seated in this game. The Game Master may have removed you before the deal.")}</p>
        <button
          type="button"
          onClick={onLeave}
          className="h-11 px-5 rounded-2xl bg-raised hover:bg-line text-sm font-semibold text-ink transition"
        >
          {t('Back to start')}
        </button>
      </div>
    );
  }

  const siblingWord =
    me.role === 'sister' ? t('Your sister') : pv.siblings.length > 1 ? t('Your brothers') : t('Your brother');
  const secrets =
    pv.fellowWolves.length > 0 ||
    pv.loverPartner ||
    pv.siblings.length > 0 ||
    me.wolfSide ||
    pv.roleModel ||
    me.charmed ? (
      <>
        {me.charmed && (
          <p className="flex items-center justify-center gap-1.5 text-charm-ink">
            <Users aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
            {t('Charmed by the Piper')}
            {pv.charmedNames.length > 0 && (
              <>
                , {t('with')} <strong className="text-ink">{pv.charmedNames.join(', ')}</strong>
              </>
            )}
          </p>
        )}
        {me.wolfSide && (
          <p className="flex items-center justify-center gap-1.5 text-danger-ink font-semibold">
            <PawPrint aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
            {hasOwnPower(state, me)
              ? t('You now hunt with the Werewolves')
              : t('You now hunt with the Werewolves (your old power is gone)')}
          </p>
        )}
        {pv.roleModel && !me.wolfSide && (
          <p className="flex items-center justify-center gap-1.5 text-accent-ink">
            <Users aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
            {t('Your role model')}: <strong className="text-ink">{pv.roleModel}</strong>
          </p>
        )}
        {pv.siblings.length > 0 && (
          <p className="flex items-center justify-center gap-1.5 text-good-ink">
            <Users aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
            {siblingWord}: <strong className="text-ink">{pv.siblings.join(', ')}</strong>
          </p>
        )}
        {pv.fellowWolves.length > 0 && (
          <p className="flex items-center justify-center gap-1.5 text-danger-ink">
            <PawPrint aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
            {t('Your pack')}: <strong className="text-ink">{pv.fellowWolves.join(', ')}</strong>
          </p>
        )}
        {pv.loverPartner && (
          <p className="flex items-center justify-center gap-1.5 text-charm-ink">
            <Heart aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
            {t('In love with')} <strong className="text-ink">{pv.loverPartner}</strong>
            {pv.loverPartnerRole && <span className="text-muted">({role(pv.loverPartnerRole)})</span>}
          </p>
        )}
      </>
    ) : undefined;

  const card = (onReveal?: () => void) => (
    <HoldRevealCard
      playerName={me.name}
      roleId={me.role}
      onExplainRole={onExplainRole}
      secrets={secrets}
      onReveal={onReveal}
    />
  );

  // The deal: everyone looks at their card before the GM opens the first night.
  if (state.phase === 'DEAL') {
    const hasPeeked = state.peekedIds.includes(me.id);
    const total = pv.roster.length;
    return (
      <div className="max-w-xl mx-auto space-y-5">
        <div className="text-center space-y-1.5 px-2">
          <h1 aria-live="polite" className="font-display text-2xl font-extrabold text-ink">
            {hasPeeked ? t('Now keep it to yourself') : t('Your card is dealt')}
          </h1>
          <p className="text-sm text-muted">
            {hasPeeked
              ? t('Put your phone face down. The Game Master starts the night once everyone has looked.')
              : t('Hold the card to look at your role. Shield the screen with your hand.')}
          </p>
        </div>
        {card(onPeeked)}
        <p className="text-center text-sm text-muted tabular-nums">
          <strong className="text-ink">{state.peekedIds.length}</strong>{' '}
          {t('of {total} players have looked', { total })}
        </p>
      </div>
    );
  }

  // Night: the phone goes dark so a lit screen never gives anyone away. The card stays one tap away.
  if (state.phase === 'NIGHT') {
    if (
      state.mode === 'NO_GM' &&
      (pv.myTurn?.kind === 'sleep' || pv.myTurn?.kind === 'act') &&
      onPlayerAction
    ) {
      return (
        <NightTurn
          turn={pv.myTurn}
          round={state.round}
          tableRules={state.tableRules}
          onAction={onPlayerAction}
        />
      );
    }
    return (
      <div className="fixed inset-0 z-40 bg-black flex flex-col items-center justify-center px-6 text-center overflow-y-auto">
        {pv.myLastWords && (
          <div
            role="status"
            className="mb-6 w-full max-w-xs bg-surface border border-accent/60 rounded-xl p-4 text-left space-y-1"
          >
            <p className="font-display text-lg font-semibold text-ink">{t('Your last words')}</p>
            <p className="text-sm text-ink/90">{t('Your last words: speak now')}</p>
          </div>
        )}
        <Moon aria-hidden="true" className="w-8 h-8 text-charm-ink/60 mb-4" />
        <h1 aria-live="polite" className="font-display text-2xl font-semibold text-ink/70">
          {t('Night {round}', { round: state.round })}
        </h1>
        <p className="mt-2 text-sm text-muted/80 max-w-xs">
          {me.alive
            ? t('Eyes closed, phone face down. The Game Master will wake you if your role acts.')
            : t('You are out of the game. Keep your eyes closed with everyone else.')}
        </p>
        <div className="mt-8 w-full max-w-xs">
          {cardAtNight ? (
            <div className="space-y-3">
              {card()}

      {showDayExtras && onPlayerAction && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setJudgePressed(true);
                onPlayerAction({ type: 'JUDGE_SIGNAL' });
              }}
              className="h-10 px-3.5 rounded-xl bg-surface hover:bg-raised text-xs font-medium text-muted hover:text-ink transition"
            >
              {t('Call a second vote')}
            </button>
            {allowSelfDestruct && (
              <button
                type="button"
                onClick={() => setConfirmSelfDestruct(true)}
                className="h-10 px-3.5 rounded-xl bg-surface hover:bg-raised text-xs font-medium text-muted hover:text-ink transition"
              >
                {t('Reveal and die')}
              </button>
            )}
          </div>

          {judgePressed && pv.judgeArmed !== undefined && (
            <p role="status" className="text-xs text-muted text-center">
              {pv.judgeArmed ? t('Second vote called') : t('Second vote cancelled')}
            </p>
          )}

          {confirmSelfDestruct && (
            <div role="alertdialog" aria-label={t('Reveal and die')} className="bg-surface rounded-2xl p-3.5 text-center space-y-2.5">
              <p className="text-sm text-ink">{t('Reveal your card and die now?')}</p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmSelfDestruct(false);
                    onPlayerAction({ type: 'SELF_DESTRUCT' });
                  }}
                  className="h-10 px-4 rounded-xl bg-danger-deep hover:bg-danger text-white text-xs font-semibold transition"
                >
                  {t('Yes, reveal')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSelfDestruct(false)}
                  className="h-10 px-4 rounded-xl bg-raised hover:bg-line text-ink text-xs font-medium transition"
                >
                  {t('Cancel')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
              <button
                type="button"
                onClick={() => setCardAtNight(false)}
                className="h-10 px-4 rounded-xl text-sm text-muted hover:text-ink"
              >
                {t('Put the card away')}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setCardAtNight(true)}
              className="h-12 px-5 rounded-full bg-white/5 text-sm font-semibold text-muted hover:text-ink hover:bg-white/10"
            >
              {t('Check my card')}
            </button>
          )}
        </div>
      </div>
    );
  }

  const fromVote = state.chainOrigin === 'DAY';
  const myFinalShot = Boolean(pv.myFinalShot);
  const myLastWords = Boolean(pv.myLastWords);
  const canHoldFire = tableRule(state, 'hunterMayHoldFire');
  const revealOnDeath = tableRule(state, 'revealOnDeath');
  const allowSelfDestruct = tableRule(state, 'wolfSelfDestruct');
  const isNoGmActionable = state.mode === 'NO_GM' && Boolean(onPlayerAction);
  const showBallot = isNoGmActionable && state.phase === 'DAY_DEBATE' && pv.myTurn?.kind === 'ballot';
  const showResolve = isNoGmActionable && state.phase === 'DAWN_RESOLVE' && pv.myTurn?.kind === 'resolve';
  const showDayExtras = isNoGmActionable && state.phase === 'DAY_DEBATE' && me.alive;
  const phaseLabel =
    state.phase === 'DAWN_RESOLVE'
      ? fromVote
        ? t('Day {round} · Hold on', { round: state.round })
        : t('Dawn {round} · Hold on', { round: state.round })
      : t('Day {round} · Debate', { round: state.round });
  const timerRunning = state.phase === 'DAY_DEBATE' && state.timer.running;
  const dawnLines = state.dawnMsgs?.length > 0 ? state.dawnMsgs.map(tm) : state.dawnSummary;

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-2 flex-wrap px-1">
        <div className="flex items-center gap-2">
          <span
            aria-live="polite"
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              state.phase === 'DAWN_RESOLVE'
                ? 'bg-danger/20 text-danger-ink'
                : 'bg-raised text-ink'
            }`}
          >
            {phaseLabel}
          </span>
          {!me.alive && !myFinalShot && !myLastWords && (
            <span className="px-2 py-0.5 rounded bg-danger/20 text-danger-ink text-xs font-medium">
              {t('Eliminated · stay silent')}
            </span>
          )}
          {myLastWords && !myFinalShot && (
            <span className="px-2 py-0.5 rounded bg-accent/20 text-accent-ink text-xs font-medium">
              {t('Your last words')}
            </span>
          )}
          {showBallot && pv.myTurn?.kind === 'ballot' && onPlayerAction && (
        <DayBallot turn={pv.myTurn} onAction={onPlayerAction} />
      )}

      {showResolve && pv.myTurn?.kind === 'resolve' && onPlayerAction && (
        <ChainPicker turn={pv.myTurn} tableRules={state.tableRules} onAction={onPlayerAction} />
      )}

      {myFinalShot && !showResolve && (
            <span className="px-2 py-0.5 rounded bg-accent/20 text-accent-ink text-xs font-medium">
              {t('Your final shot')}
            </span>
          )}
        </div>
      </div>

      {showBallot && pv.myTurn?.kind === 'ballot' && onPlayerAction && (
        <DayBallot turn={pv.myTurn} onAction={onPlayerAction} />
      )}

      {showResolve && pv.myTurn?.kind === 'resolve' && onPlayerAction && (
        <ChainPicker turn={pv.myTurn} tableRules={state.tableRules} onAction={onPlayerAction} />
      )}

      {myFinalShot && !showResolve && (
        <section
          role="status"
          aria-labelledby="final-shot-heading"
          className="bg-surface border border-accent/60 rounded-xl p-4 flex items-center gap-3.5"
        >
          <Crosshair aria-hidden="true" className="w-6 h-6 text-accent-ink shrink-0" />
          <div className="space-y-1">
            <h2 id="final-shot-heading" className="font-display text-lg font-semibold text-ink">
              {t('Your final shot')}
            </h2>
            <p className="text-sm text-ink/90">
              {canHoldFire
                ? t('Your final shot: tell the Game Master who you shoot, or hold fire.')
                : t('Your final shot: tell the Game Master who you shoot.')}
            </p>
          </div>
        </section>
      )}

      {myLastWords && (
        <section
          role="status"
          aria-labelledby="last-words-heading"
          className="bg-surface border border-accent/60 rounded-xl p-4 space-y-1"
        >
          <h2 id="last-words-heading" className="font-display text-lg font-semibold text-ink">
            {t('Your last words')}
          </h2>
          <p className="text-sm text-ink/90">{t('Your last words: speak now')}</p>
        </section>
      )}

      {timerRunning && (
        <div
          role="timer"
          aria-label={t('Debate time left')}
          className="bg-surface rounded-3xl py-4 flex flex-col items-center gap-0.5 text-ink"
        >
          <span className="text-sm font-medium text-muted flex items-center gap-1.5">
            <Timer aria-hidden="true" className="w-4 h-4 text-accent-ink" />
            {t('Debate ends in')}
          </span>
          <span className="text-5xl font-extrabold tabular-nums tracking-tight">{formatClock(displaySeconds)}</span>
        </div>
      )}

      {(state.phase === 'DAY_DEBATE' || (state.phase === 'DAWN_RESOLVE' && !fromVote)) && (
        <section
          aria-labelledby="last-night"
          className="bg-surface rounded-3xl overflow-hidden space-y-1.5 pb-4"
        >
          <img src="/cards/dawn-banner.webp" alt="" className="w-full h-24 object-cover" />
          <h2 id="last-night" className="font-display text-lg font-bold text-ink px-4 pt-2">
            {t('Last night')}
          </h2>
          {dawnLines.length > 0 ? (
            <ul className="space-y-1 px-4">
              {dawnLines.map((line, i) => (
                <li key={i} className="text-sm text-danger-ink font-medium flex items-center gap-2">
                  <Skull aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                  {line}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-good-ink font-medium px-4">{t('A peaceful night. Nobody died.')}</p>
          )}
          {state.ravenMark && (
            <p className="text-sm text-accent-ink px-4">
              {t('The Raven marked {name}: two votes against them today.', { name: state.ravenMark })}
            </p>
          )}
        </section>
      )}

      {state.phase === 'DAY_DEBATE' &&
        state.scapegoatVoters !== null &&
        me.alive &&
        (() => {
          const myEntry = pv.roster.find((p) => p.id === me.id);
          const mayVote = state.scapegoatVoters.includes(me.id) && myEntry?.revealedRole !== 'village_idiot';
          const allowedNames = pv.roster
            .filter((p) => p.alive && p.revealedRole !== 'village_idiot' && state.scapegoatVoters!.includes(p.id))
            .map((p) => p.name);
          return (
            <section
              role="status"
              className={`bg-surface rounded-xl p-3.5 border ${
                mayVote ? 'border-good/50' : 'border-danger/40'
              } space-y-1`}
            >
              <p className={`text-sm font-semibold ${mayVote ? 'text-good-ink' : 'text-danger-ink'}`}>
                {mayVote
                  ? t('The Scapegoat allowed you to vote today.')
                  : t('The Scapegoat barred you from voting today.')}
              </p>
              <p className="text-xs text-muted">
                {allowedNames.length > 0
                  ? t('Voters today: {names}', { names: allowedNames.join(', ') })
                  : t('Nobody may vote today.')}
              </p>
            </section>
          );
        })()}

      {!me.alive && !myFinalShot && !myLastWords && (
        <section
          aria-labelledby="you-died"
          className="bg-danger/10 border-2 border-danger/40 rounded-3xl p-4 flex items-center gap-4"
        >
          <img src="/cards/death-card.webp" alt="" className="w-20 aspect-[3/4] rounded-xl object-cover shrink-0" />
          <div className="space-y-1">
            <h2 id="you-died" className="font-display text-lg font-bold text-ink">
              {t('You have died')}
            </h2>
            <p className="text-sm text-muted">
              {revealOnDeath
                ? t('Your card is revealed. Stay at the table, but no more words, hints or votes.')
                : t('Your card stays hidden. Stay at the table, but no more words, hints or votes.')}
            </p>
          </div>
        </section>
      )}

      {card()}

      {showDayExtras && onPlayerAction && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setJudgePressed(true);
                onPlayerAction({ type: 'JUDGE_SIGNAL' });
              }}
              className="h-10 px-3.5 rounded-xl bg-surface hover:bg-raised text-xs font-medium text-muted hover:text-ink transition"
            >
              {t('Call a second vote')}
            </button>
            {allowSelfDestruct && (
              <button
                type="button"
                onClick={() => setConfirmSelfDestruct(true)}
                className="h-10 px-3.5 rounded-xl bg-surface hover:bg-raised text-xs font-medium text-muted hover:text-ink transition"
              >
                {t('Reveal and die')}
              </button>
            )}
          </div>

          {judgePressed && pv.judgeArmed !== undefined && (
            <p role="status" className="text-xs text-muted text-center">
              {pv.judgeArmed ? t('Second vote called') : t('Second vote cancelled')}
            </p>
          )}

          {confirmSelfDestruct && (
            <div role="alertdialog" aria-label={t('Reveal and die')} className="bg-surface rounded-2xl p-3.5 text-center space-y-2.5">
              <p className="text-sm text-ink">{t('Reveal your card and die now?')}</p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmSelfDestruct(false);
                    onPlayerAction({ type: 'SELF_DESTRUCT' });
                  }}
                  className="h-10 px-4 rounded-xl bg-danger-deep hover:bg-danger text-white text-xs font-semibold transition"
                >
                  {t('Yes, reveal')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSelfDestruct(false)}
                  className="h-10 px-4 rounded-xl bg-raised hover:bg-line text-ink text-xs font-medium transition"
                >
                  {t('Cancel')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <section aria-labelledby="village-heading" className="space-y-2 px-1">
        <div className="flex items-baseline justify-between">
          <h2 id="village-heading" className="font-display text-lg font-bold text-ink">
            {t('The village')}
          </h2>
          <span className="text-xs text-muted">
            {revealOnDeath ? t('Cards are revealed on death') : t('Roles stay hidden until the game ends')}
          </span>
        </div>
        <ul className="bg-surface rounded-3xl px-4 divide-y divide-line/60">
          {pv.roster.map((p) => (
            <li key={p.id} className="h-12 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className={`text-sm font-medium truncate ${!p.alive ? 'line-through text-muted' : 'text-ink'}`}
                >
                  {p.name}
                </span>
                {p.id === me.id && (
                  <span className="px-2 py-0.5 rounded-full bg-accent/15 text-accent-ink text-xs font-medium">
                    {t('You')}
                  </span>
                )}
                {p.isCaptain && <Crown aria-label={t('Captain')} className="w-3.5 h-3.5 text-gold shrink-0" />}
              </span>
              {p.revealedRole ? (
                <span
                  className={`text-xs shrink-0 ${WOLF_ROLES.includes(p.revealedRole) ? 'text-danger-ink' : 'text-muted'}`}
                >
                  {role(p.revealedRole)} · {p.alive ? t('spared, no vote') : t('dead')}
                </span>
              ) : !p.alive ? (
                <span className="text-xs shrink-0 text-muted">{t('dead')}</span>
              ) : (
                state.phase === 'DAY_DEBATE' &&
                state.scapegoatVoters !== null &&
                !state.scapegoatVoters.includes(p.id) && (
                  <span className="text-xs shrink-0 text-muted">{t('no vote today')}</span>
                )
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
