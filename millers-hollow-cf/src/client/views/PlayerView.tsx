import { useState } from 'react';
import { Crosshair, Crown, Heart, Moon, PawPrint, Skull, Timer, Users } from 'lucide-react';
import { hasOwnPower } from '../../shared/engine';
import { WOLF_ROLES } from '../../shared/roles';
import { tableRule } from '../../shared/tableRules';
import type { ProjectedRoomState, RoleId } from '../../shared/types';
import { HoldRevealCard } from '../components/HoldRevealCard';
import { useT } from '../lib/i18n';

interface PlayerViewProps {
  state: ProjectedRoomState;
  displaySeconds: number;
  onExplainRole: (roleId: RoleId) => void;
  onPeeked: () => void;
}

function formatClock(totalSec: number) {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function PlayerView({ state, displaySeconds, onExplainRole, onPeeked }: PlayerViewProps) {
  const { t, tm, role } = useT();
  const [cardAtNight, setCardAtNight] = useState(false);
  const pv = state.playerView!;
  const me = pv.me;
  if (!me) {
    return (
      <div
        role="alert"
        className="max-w-sm mx-auto mt-16 bg-slateink border border-crimson/50 rounded-2xl p-6 text-center text-sm text-parchment"
      >
        {t("You're not seated in this game. The Game Master may have removed you before the deal.")}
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
          <p className="flex items-center justify-center gap-1.5 text-plum-ink">
            <Users aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
            {t('Charmed by the Piper')}
            {pv.charmedNames.length > 0 && (
              <>
                , {t('with')} <strong className="text-parchment">{pv.charmedNames.join(', ')}</strong>
              </>
            )}
          </p>
        )}
        {me.wolfSide && (
          <p className="flex items-center justify-center gap-1.5 text-crimson-ink font-semibold">
            <PawPrint aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
            {hasOwnPower(state, me)
              ? t('You now hunt with the Werewolves')
              : t('You now hunt with the Werewolves (your old power is gone)')}
          </p>
        )}
        {pv.roleModel && !me.wolfSide && (
          <p className="flex items-center justify-center gap-1.5 text-amberlamp">
            <Users aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
            {t('Your role model')}: <strong className="text-parchment">{pv.roleModel}</strong>
          </p>
        )}
        {pv.siblings.length > 0 && (
          <p className="flex items-center justify-center gap-1.5 text-sage-ink">
            <Users aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
            {siblingWord}: <strong className="text-parchment">{pv.siblings.join(', ')}</strong>
          </p>
        )}
        {pv.fellowWolves.length > 0 && (
          <p className="flex items-center justify-center gap-1.5 text-crimson-ink">
            <PawPrint aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
            {t('Your pack')}: <strong className="text-parchment">{pv.fellowWolves.join(', ')}</strong>
          </p>
        )}
        {pv.loverPartner && (
          <p className="flex items-center justify-center flex-wrap gap-1.5 text-plum-ink">
            <Heart aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
            {t('In love with')} <strong className="text-parchment">{pv.loverPartner}</strong>
            {pv.loverPartnerRole && <span className="text-ash">({role(pv.loverPartnerRole)})</span>}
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
          <h1 aria-live="polite" className="font-serif text-2xl font-semibold text-parchment">
            {hasPeeked ? t('Now keep it to yourself') : t('Your card is dealt')}
          </h1>
          <p className="text-sm text-ash">
            {hasPeeked
              ? t('Put your phone face down. The Game Master starts the night once everyone has looked.')
              : t('Hold the card to look at your role. Shield the screen with your hand.')}
          </p>
        </div>
        {card(onPeeked)}
        <p className="text-center text-sm text-ash tabular-nums">
          <strong className="text-parchment">{state.peekedIds.length}</strong>{' '}
          {t('of {total} players have looked', { total })}
        </p>
      </div>
    );
  }

  // Night: the phone goes dark so a lit screen never gives anyone away. The card stays one tap away.
  if (state.phase === 'NIGHT') {
    return (
      <div className="fixed inset-0 z-40 bg-black flex flex-col items-center justify-center px-6 text-center overflow-y-auto">
        {pv.myLastWords && (
          <div
            role="status"
            className="mb-6 w-full max-w-xs bg-slateink border border-amberlamp/60 rounded-xl p-4 text-left space-y-1"
          >
            <p className="font-serif text-lg font-semibold text-parchment">{t('Your last words')}</p>
            <p className="text-sm text-parchment/90">{t('Your last words: speak now')}</p>
          </div>
        )}
        <Moon aria-hidden="true" className="w-8 h-8 text-plum-ink/60 mb-4" />
        <h1 aria-live="polite" className="font-serif text-2xl font-semibold text-parchment/70">
          {t('Night {round}', { round: state.round })}
        </h1>
        <p className="mt-2 text-sm text-ash/80 max-w-xs">
          {me.alive
            ? t('Eyes closed, phone face down. The Game Master will wake you if your role acts.')
            : t('You are out of the game. Keep your eyes closed with everyone else.')}
        </p>
        <div className="mt-8 w-full max-w-xs">
          {cardAtNight ? (
            <div className="space-y-3">
              {card()}
              <button
                type="button"
                onClick={() => setCardAtNight(false)}
                className="h-10 px-4 rounded-lg text-sm text-ash hover:text-parchment"
              >
                {t('Put the card away')}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setCardAtNight(true)}
              className="h-11 px-4 rounded-lg border border-hairline text-sm text-ash hover:text-parchment hover:border-parchment/30"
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
            className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold uppercase ${
              state.phase === 'DAWN_RESOLVE'
                ? 'bg-crimson/20 text-crimson-ink border border-crimson/40'
                : 'bg-amberlamp/20 text-amberlamp border border-amberlamp/40'
            }`}
          >
            {phaseLabel}
          </span>
          {!me.alive && !myFinalShot && !myLastWords && (
            <span className="px-2 py-0.5 rounded bg-crimson/20 text-crimson-ink text-xs font-medium">
              {t('Eliminated · stay silent')}
            </span>
          )}
          {myLastWords && !myFinalShot && (
            <span className="px-2 py-0.5 rounded bg-amberlamp/20 text-amberlamp text-xs font-medium">
              {t('Your last words')}
            </span>
          )}
          {myFinalShot && (
            <span className="px-2 py-0.5 rounded bg-amberlamp/20 text-amberlamp text-xs font-medium">
              {t('Your final shot')}
            </span>
          )}
        </div>
      </div>

      {myFinalShot && (
        <section
          role="status"
          aria-labelledby="final-shot-heading"
          className="bg-slateink border border-amberlamp/60 rounded-xl p-4 flex items-center gap-3.5"
        >
          <Crosshair aria-hidden="true" className="w-6 h-6 text-amberlamp shrink-0" />
          <div className="space-y-1">
            <h2 id="final-shot-heading" className="font-serif text-lg font-semibold text-parchment">
              {t('Your final shot')}
            </h2>
            <p className="text-sm text-parchment/90">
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
          className="bg-slateink border border-amberlamp/60 rounded-xl p-4 space-y-1"
        >
          <h2 id="last-words-heading" className="font-serif text-lg font-semibold text-parchment">
            {t('Your last words')}
          </h2>
          <p className="text-sm text-parchment/90">{t('Your last words: speak now')}</p>
        </section>
      )}

      {timerRunning && (
        <div
          role="timer"
          aria-label={t('Debate time left')}
          className="flex items-center justify-center gap-2 text-parchment"
        >
          <Timer aria-hidden="true" className="w-5 h-5 text-amberlamp" />
          <span className="text-sm text-ash">{t('Debate ends in')}</span>
          <span className="font-mono text-2xl font-semibold tabular-nums">{formatClock(displaySeconds)}</span>
        </div>
      )}

      {(state.phase === 'DAY_DEBATE' || (state.phase === 'DAWN_RESOLVE' && !fromVote)) && (
        <section
          aria-labelledby="last-night"
          className="bg-slateink border border-hairline rounded-xl overflow-hidden space-y-1.5 pb-3.5"
        >
          <img src="/cards/dawn-banner.webp" alt="" className="w-full h-24 object-cover" />
          <h2 id="last-night" className="text-sm font-semibold text-ash px-3.5 pt-2">
            {t('Last night')}
          </h2>
          {dawnLines.length > 0 ? (
            <ul className="space-y-1 px-3.5">
              {dawnLines.map((line, i) => (
                <li key={i} className="text-sm text-crimson-ink font-medium flex items-center gap-2">
                  <Skull aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                  {line}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-sage-ink font-medium px-3.5">{t('A peaceful night. Nobody died.')}</p>
          )}
          {state.ravenMark && (
            <p className="text-sm text-amberlamp px-3.5">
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
              className={`bg-slateink rounded-xl p-3.5 border ${
                mayVote ? 'border-sage/50' : 'border-crimson/40'
              } space-y-1`}
            >
              <p className={`text-sm font-semibold ${mayVote ? 'text-sage-ink' : 'text-crimson-ink'}`}>
                {mayVote
                  ? t('The Scapegoat allowed you to vote today.')
                  : t('The Scapegoat barred you from voting today.')}
              </p>
              <p className="text-xs text-ash">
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
          className="bg-slateink border border-crimson/40 rounded-xl p-3.5 flex items-center gap-3.5"
        >
          <img src="/cards/death-card.webp" alt="" className="w-20 aspect-[3/4] rounded-lg object-cover shrink-0" />
          <div className="space-y-1">
            <h2 id="you-died" className="font-serif text-lg font-semibold text-parchment">
              {t('You have died')}
            </h2>
            <p className="text-sm text-ash">
              {revealOnDeath
                ? t('Your card is revealed. Stay at the table, but no more words, hints or votes.')
                : t('Your card stays hidden. Stay at the table, but no more words, hints or votes.')}
            </p>
          </div>
        </section>
      )}

      {card()}

      <section aria-labelledby="village-heading" className="space-y-2 px-1">
        <div className="flex items-baseline justify-between">
          <h2 id="village-heading" className="text-sm font-semibold text-ash">
            {t('The village')}
          </h2>
          <span className="text-xs text-ash">
            {revealOnDeath ? t('Cards are revealed on death') : t('Roles stay hidden until the game ends')}
          </span>
        </div>
        <ul className="divide-y divide-hairline border-y border-hairline">
          {pv.roster.map((p) => (
            <li key={p.id} className="h-12 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className={`text-sm font-medium truncate ${!p.alive ? 'line-through text-ash' : 'text-parchment'}`}
                >
                  {p.name}
                </span>
                {p.id === me.id && (
                  <span className="px-1.5 py-0.5 rounded bg-amberlamp/15 text-amberlamp text-xs font-medium">
                    {t('You')}
                  </span>
                )}
                {p.isCaptain && <Crown aria-label={t('Captain')} className="w-3.5 h-3.5 text-amberlamp shrink-0" />}
              </span>
              {p.revealedRole ? (
                <span
                  className={`text-xs shrink-0 ${WOLF_ROLES.includes(p.revealedRole) ? 'text-crimson-ink' : 'text-ash'}`}
                >
                  {role(p.revealedRole)} · {p.alive ? t('spared, no vote') : t('dead')}
                </span>
              ) : !p.alive ? (
                <span className="text-xs shrink-0 text-ash">{t('dead')}</span>
              ) : (
                state.phase === 'DAY_DEBATE' &&
                state.scapegoatVoters !== null &&
                !state.scapegoatVoters.includes(p.id) && (
                  <span className="text-xs shrink-0 text-ash">{t('no vote today')}</span>
                )
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
