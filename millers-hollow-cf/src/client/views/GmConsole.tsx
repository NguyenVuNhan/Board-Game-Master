import { ArrowRight, Check, Crosshair, Crown, Heart, Moon, Skull, Sun, Timer, Undo2, WifiOff } from 'lucide-react';
import { ROLES } from '../../shared/roles';
import type { GmAction, ProjectedRoomState } from '../../shared/types';

interface GmConsoleProps {
  state: ProjectedRoomState;
  displaySeconds: number;
  onGmAction: (action: GmAction) => void;
  onUndo: () => void;
  onTimerControl: (op: 'START' | 'PAUSE' | 'RESET', seconds?: number) => void;
}

function formatClock(totalSec: number) {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const chip = 'h-9 px-3 rounded-lg text-xs font-medium border transition flex items-center gap-1.5';

export function GmConsole({ state, displaySeconds, onGmAction, onUndo, onTimerControl }: GmConsoleProps) {
  const gm = state.gmState!;
  // Living players first (stable within each group): they are the ones the GM acts on.
  const players = gm.players
    .filter((p) => !p.isHost)
    .sort((a, b) => Number(b.alive) - Number(a.alive));
  const aliveCount = players.filter((p) => p.alive).length;
  const wolvesAlive = players.filter((p) => p.alive && p.role === 'werewolf').length;
  const offlineCount = players.filter((p) => !p.connected).length;
  const fromVote = state.chainOrigin === 'DAY';
  const currentNightRole = state.phase === 'NIGHT' ? gm.nightQueue[gm.nightStepIndex] : null;
  const pn = gm.pendingNight;
  const isLastStep = gm.nightStepIndex === gm.nightQueue.length - 1;
  const nextLabel = isLastStep ? 'Reveal Dawn' : 'Next Role';

  const getPlayer = (id: string | null) => players.find((p) => p.id === id) ?? null;
  const nextStep = () => onGmAction({ type: 'NEXT_NIGHT_STEP' });

  const phaseBadge =
    state.phase === 'NIGHT'
      ? { text: `Night ${state.round}`, cls: 'bg-plum/20 text-plum-ink border-plum/40' }
      : state.phase === 'DAWN_RESOLVE'
      ? { text: `${fromVote ? 'Day' : 'Dawn'} ${state.round}`, cls: 'bg-crimson/20 text-crimson-ink border-crimson/40' }
      : { text: `Day ${state.round}`, cls: 'bg-amberlamp/20 text-amberlamp border-amberlamp/40' };

  return (
    <div className={`space-y-4 ${state.phase === 'NIGHT' ? 'pb-20 sm:pb-0' : ''}`}>
      {/* Status & Timer Strip */}
      <div className="bg-slateink border border-hairline rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold uppercase tracking-wider border ${phaseBadge.cls}`}
          >
            {phaseBadge.text}
          </span>
          <p className="text-xs text-ash tabular-nums">
            <strong className="text-parchment">{aliveCount}</strong> alive ·{' '}
            <strong className="text-crimson-ink">{wolvesAlive}</strong> {wolvesAlive === 1 ? 'wolf' : 'wolves'}
            {offlineCount > 0 && (
              <>
                {' · '}
                <strong className="text-parchment">{offlineCount}</strong> offline
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-obsidian border border-hairline rounded-lg pl-2.5 pr-1 h-10">
            <Timer aria-hidden="true" className="w-3.5 h-3.5 text-amberlamp" />
            <span
              role="timer"
              aria-label="Debate timer"
              className="font-mono text-sm font-semibold text-parchment tabular-nums ml-1 mr-1"
            >
              {formatClock(displaySeconds)}
            </span>
            <button
              type="button"
              onClick={() => onTimerControl(state.timer.running ? 'PAUSE' : 'START')}
              className="h-8 px-2.5 rounded-md hover:bg-slatehover text-xs font-medium text-amberlamp"
            >
              {state.timer.running ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => onTimerControl('START', 60)}
              aria-label="Restart timer at 60 seconds"
              className="h-8 px-2 rounded-md hover:bg-slatehover text-xs text-ash hover:text-parchment font-mono"
            >
              60s
            </button>
          </div>
          <button
            type="button"
            disabled={gm.undoDepth === 0}
            onClick={onUndo}
            aria-label={gm.undoDepth > 0 ? `Undo last action (${gm.undoDepth} available)` : 'Nothing to undo'}
            className="h-10 px-3 rounded-lg bg-obsidian border border-hairline hover:border-amberlamp/50 disabled:text-ash disabled:hover:border-hairline disabled:cursor-not-allowed text-xs text-parchment flex items-center gap-1.5 transition"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo
            {gm.undoDepth > 0 && <span className="font-mono text-ash tabular-nums">{gm.undoDepth}</span>}
          </button>
        </div>
      </div>

      {/* Active Night Script */}
      {state.phase === 'NIGHT' &&
        currentNightRole &&
        (() => {
          const role = ROLES[currentNightRole];
          const holders = players.filter((p) => p.role === currentNightRole);
          const allDead = holders.length > 0 && holders.every((p) => !p.alive);
          const lg = players.find((p) => p.role === 'little_girl' && p.alive);
          const seerTarget = getPlayer(pn.seerCheckedId);
          const wolfVictim = getPlayer(pn.wolfTargetId);
          const poisonVictim = getPlayer(pn.witchPoisonId);

          return (
            <section
              aria-labelledby="night-step-heading"
              className="bg-slateink border border-amberlamp/40 rounded-2xl p-4 sm:p-5 lantern-active"
            >
              <div className="flex items-start gap-4">
                <img
                  src={role.img}
                  alt=""
                  className="w-16 h-21 rounded-lg object-cover border border-hairline shrink-0 hidden sm:block"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-mono text-amberlamp tabular-nums">
                        Step {gm.nightStepIndex + 1}/{gm.nightQueue.length}
                      </span>
                      <h2 id="night-step-heading" className="font-serif text-lg sm:text-xl font-semibold text-parchment">
                        {role.name}
                      </h2>
                      {allDead && (
                        <span className="px-2 py-0.5 rounded bg-crimson/20 border border-crimson/40 text-[11px] font-mono text-crimson-ink uppercase">
                          Dead · Bluff call
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={nextStep}
                      className="hidden sm:flex h-10 px-4 rounded-lg bg-amberlamp text-obsidian font-semibold text-xs hover:brightness-110 transition items-center gap-1.5"
                    >
                      {nextLabel}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-sm text-parchment/90 italic mt-2 leading-relaxed">“{role.script}”</p>
                  {allDead && (
                    <p className="text-xs text-ash mt-1.5">
                      Read the call aloud anyway and pause, so nobody learns this role is gone.
                    </p>
                  )}

                  {currentNightRole === 'thief' && !allDead && (
                    <div className="mt-3 pt-3 border-t border-hairline flex flex-wrap gap-2">
                      {gm.spareCards.map((c, idx) => (
                        <button
                          key={`${c}-${idx}`}
                          type="button"
                          onClick={() => onGmAction({ type: 'THIEF_SWAP', spareIndex: idx })}
                          className="h-11 pl-1.5 pr-3 rounded-lg bg-obsidian border border-amberlamp/40 hover:bg-amberlamp/15 text-xs font-medium text-parchment flex items-center gap-2"
                        >
                          <img src={ROLES[c].img} alt="" className="w-6 h-8 rounded object-cover" />
                          Take {ROLES[c].name}
                        </button>
                      ))}
                    </div>
                  )}

                  {currentNightRole === 'seer' && !allDead && seerTarget && (
                    <div role="status" className="mt-3 flex items-center gap-3 bg-obsidian rounded-xl p-2.5">
                      <img src={ROLES[seerTarget.role].img} alt="" className="w-9 h-12 rounded object-cover" />
                      <div className="text-xs">
                        <div className="text-ash">
                          The Seer sees <strong className="text-parchment">{seerTarget.name}</strong> as
                        </div>
                        <div
                          className={`font-serif text-base font-semibold ${
                            seerTarget.role === 'werewolf' ? 'text-crimson-ink' : 'text-sage-ink'
                          }`}
                        >
                          {ROLES[seerTarget.role].name} ({ROLES[seerTarget.role].teamLabel})
                        </div>
                      </div>
                    </div>
                  )}

                  {currentNightRole === 'werewolf' && (
                    <div className="mt-3 pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-xs text-ash">
                      <p>
                        Victim:{' '}
                        <strong className={wolfVictim ? 'text-crimson-ink' : 'text-parchment'}>
                          {wolfVictim ? wolfVictim.name : 'tap Target on a player below'}
                        </strong>
                      </p>
                      {lg && (
                        <button
                          type="button"
                          aria-pressed={pn.littleGirlCaught}
                          onClick={() => onGmAction({ type: 'TOGGLE_LITTLE_GIRL_CAUGHT' })}
                          className={`${chip} ${
                            pn.littleGirlCaught
                              ? 'bg-crimson-deep text-parchment border-crimson-deep'
                              : 'bg-obsidian border-crimson/40 text-crimson-ink hover:bg-crimson/10'
                          }`}
                        >
                          {pn.littleGirlCaught && <Check className="w-3.5 h-3.5" />}
                          {pn.littleGirlCaught ? `Little Girl (${lg.name}) caught` : `Catch Little Girl (${lg.name})`}
                        </button>
                      )}
                    </div>
                  )}

                  {currentNightRole === 'witch' && !allDead && (
                    <div className="mt-3 pt-3 border-t border-hairline space-y-2 text-xs text-ash">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p>
                          Werewolf victim:{' '}
                          <strong className={wolfVictim ? 'text-crimson-ink' : 'text-parchment'}>
                            {wolfVictim ? wolfVictim.name : 'none'}
                          </strong>
                        </p>
                        <button
                          type="button"
                          aria-pressed={pn.witchHealed}
                          disabled={gm.witchPotions.healUsed || !wolfVictim}
                          onClick={() => onGmAction({ type: 'WITCH_TOGGLE_HEAL' })}
                          className={`${chip} ${
                            pn.witchHealed
                              ? 'bg-sage text-obsidian border-sage font-semibold'
                              : 'bg-obsidian border-sage/50 text-sage-ink hover:bg-sage/15 disabled:border-hairline disabled:text-ash disabled:hover:bg-obsidian disabled:cursor-not-allowed'
                          }`}
                        >
                          {pn.witchHealed && <Check className="w-3.5 h-3.5" />}
                          {gm.witchPotions.healUsed ? 'Heal potion used' : pn.witchHealed ? 'Healing' : 'Use heal potion'}
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2 min-h-9">
                        <p>
                          Poison:{' '}
                          <span className="text-parchment">
                            {gm.witchPotions.poisonUsed
                              ? 'already used'
                              : poisonVictim
                              ? `on ${poisonVictim.name}`
                              : 'tap Poison on a player below'}
                          </span>
                        </p>
                        {pn.witchPoisonId && (
                          <button
                            type="button"
                            onClick={() => onGmAction({ type: 'WITCH_SET_POISON', playerId: null })}
                            className="h-9 px-3 rounded-lg text-xs font-medium text-plum-ink hover:bg-plum/15"
                          >
                            Clear poison
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>
          );
        })()}

      {state.phase === 'DAWN_RESOLVE' &&
        gm.pendingResolutions[0] &&
        (() => {
          const res = gm.pendingResolutions[0];
          const actor = getPlayer(res.playerId);
          const isHunter = res.type === 'HUNTER_SHOT';
          return (
            <section className="bg-slateink border border-crimson/60 rounded-2xl p-5 space-y-2">
              <h2 className="font-serif text-xl font-semibold text-parchment flex items-center gap-2">
                {isHunter ? (
                  <Crosshair aria-hidden="true" className="w-5 h-5 text-crimson-ink shrink-0" />
                ) : (
                  <Crown aria-hidden="true" className="w-5 h-5 text-amberlamp shrink-0" />
                )}
                {isHunter
                  ? `${actor?.name ?? 'The Hunter'} takes a final shot`
                  : `${actor?.name ?? 'The Captain'} names a successor`}
              </h2>
              <p className="text-sm text-ash">
                {isHunter
                  ? 'Ask the Hunter who they shoot, then tap Shoot on that player. This must happen before play continues.'
                  : 'Ask the dying Captain who inherits the badge, then tap Make Captain on that player.'}
                {fromVote && ' Unless that ends the game, night falls right after.'}
              </p>
              {!fromVote && state.dawnSummary.length > 0 && (
                <div className="pt-2 space-y-1">
                  <h3 className="text-xs font-semibold text-ash">Announce last night's deaths first</h3>
                  <ul className="space-y-1">
                    {state.dawnSummary.map((line, i) => (
                      <li key={i} className="text-sm text-crimson-ink font-medium flex items-center gap-2">
                        <Skull aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          );
        })()}

      {state.phase === 'DAY_DEBATE' && (
        <section className="bg-slateink border border-amberlamp/40 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-serif text-xl font-semibold text-parchment flex items-center gap-2">
              <Sun aria-hidden="true" className="w-5 h-5 text-amberlamp shrink-0" />
              Day {state.round}: debate and vote
            </h2>
            <button
              type="button"
              onClick={() => onGmAction({ type: 'SKIP_VOTE_TO_NIGHT' })}
              className="h-10 px-4 rounded-lg bg-obsidian border border-hairline hover:border-amberlamp/50 text-xs font-medium text-parchment flex items-center justify-center gap-1.5"
            >
              <Moon className="w-3.5 h-3.5 text-amberlamp" />
              Tie, nobody out: go to Night {state.round + 1}
            </button>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-ash">Last night</h3>
            {state.dawnSummary.length > 0 ? (
              <ul className="space-y-1">
                {state.dawnSummary.map((line, i) => (
                  <li key={i} className="text-sm text-crimson-ink font-medium flex items-center gap-2">
                    <Skull aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                    {line}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-sage-ink font-medium">A peaceful night. Nobody died.</p>
            )}
          </div>
        </section>
      )}

      {/* Player Action Grid */}
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5" aria-label="Players">
        {players.map((p) => {
          const role = ROLES[p.role];
          const isWolfTarget = state.phase === 'NIGHT' && pn.wolfTargetId === p.id;
          const isPoisonTarget = state.phase === 'NIGHT' && pn.witchPoisonId === p.id;
          const isCupidPick = state.phase === 'NIGHT' && pn.cupidPicked.includes(p.id);
          return (
            <li
              key={p.id}
              className={`border rounded-xl p-3 flex items-center justify-between gap-2.5 ${
                !p.alive
                  ? 'bg-obsidian border-hairline'
                  : isWolfTarget
                  ? 'bg-crimson/5 border-crimson'
                  : isPoisonTarget
                  ? 'bg-plum/5 border-plum'
                  : 'bg-slateink border-hairline'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={role.img}
                  alt=""
                  className={`w-10 h-13 rounded-md object-cover border border-hairline shrink-0 ${
                    !p.alive ? 'grayscale brightness-50' : ''
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`font-medium text-sm truncate ${!p.alive ? 'line-through text-ash' : 'text-parchment'}`}
                    >
                      {p.name}
                    </span>
                    {p.isCaptain && <Crown aria-label="Captain" className="w-3.5 h-3.5 text-amberlamp shrink-0" />}
                    {p.loverId && <Heart aria-label="Lover" className="w-3.5 h-3.5 text-plum-ink shrink-0" />}
                    {!p.connected && (
                      <span className="flex items-center gap-1 text-[11px] text-ash shrink-0">
                        <WifiOff aria-hidden="true" className="w-3 h-3" />
                        offline
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-[11px] truncate ${
                      p.role === 'werewolf' && p.alive ? 'text-crimson-ink' : 'text-ash'
                    }`}
                  >
                    {role.name}
                    {!p.alive ? ' · dead' : ''}
                  </div>
                </div>
              </div>

              {p.alive && (
                <div className="shrink-0">
                  {state.phase === 'NIGHT' && currentNightRole === 'cupid' && (
                    <button
                      type="button"
                      aria-pressed={isCupidPick}
                      onClick={() => onGmAction({ type: 'CUPID_TOGGLE', playerId: p.id })}
                      className={`${chip} ${
                        isCupidPick
                          ? 'bg-plum-deep text-parchment border-plum-deep'
                          : 'bg-obsidian border-hairline hover:border-plum text-parchment'
                      }`}
                    >
                      <Heart className="w-3.5 h-3.5" />
                      {isCupidPick ? 'Linked' : 'Link'}
                    </button>
                  )}
                  {state.phase === 'NIGHT' && currentNightRole === 'seer' && (
                    <button
                      type="button"
                      aria-pressed={pn.seerCheckedId === p.id}
                      onClick={() => onGmAction({ type: 'SEER_INSPECT', playerId: p.id })}
                      className={`${chip} bg-obsidian border-amberlamp/40 hover:bg-amberlamp/15 text-amberlamp`}
                    >
                      Inspect
                    </button>
                  )}
                  {state.phase === 'NIGHT' && currentNightRole === 'werewolf' && (
                    <button
                      type="button"
                      aria-pressed={isWolfTarget}
                      onClick={() => onGmAction({ type: 'WOLF_TARGET', playerId: p.id })}
                      className={`${chip} ${
                        isWolfTarget
                          ? 'bg-crimson-deep text-parchment border-crimson-deep'
                          : 'bg-obsidian border-crimson/40 hover:bg-crimson/15 text-crimson-ink'
                      }`}
                    >
                      {isWolfTarget && <Check className="w-3.5 h-3.5" />}
                      Target
                    </button>
                  )}
                  {state.phase === 'NIGHT' && currentNightRole === 'witch' && !gm.witchPotions.poisonUsed && (
                    <button
                      type="button"
                      aria-pressed={isPoisonTarget}
                      onClick={() => onGmAction({ type: 'WITCH_SET_POISON', playerId: p.id })}
                      className={`${chip} ${
                        isPoisonTarget
                          ? 'bg-plum-deep text-parchment border-plum-deep'
                          : 'bg-obsidian border-plum/40 hover:bg-plum/15 text-plum-ink'
                      }`}
                    >
                      {isPoisonTarget && <Check className="w-3.5 h-3.5" />}
                      Poison
                    </button>
                  )}
                  {state.phase === 'DAWN_RESOLVE' && gm.pendingResolutions[0] && (
                    <button
                      type="button"
                      onClick={() => onGmAction({ type: 'RESOLVE_CHAIN', targetId: p.id })}
                      className={`${chip} font-semibold bg-crimson-deep border-crimson-deep text-parchment hover:brightness-110`}
                    >
                      {gm.pendingResolutions[0].type === 'HUNTER_SHOT' ? 'Shoot' : 'Make Captain'}
                    </button>
                  )}
                  {state.phase === 'DAY_DEBATE' && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-pressed={p.isCaptain}
                        aria-label={`${p.isCaptain ? 'Remove' : 'Make'} ${p.name} Captain (vote counts double)`}
                        onClick={() => onGmAction({ type: 'TOGGLE_CAPTAIN', playerId: p.id })}
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center transition ${
                          p.isCaptain
                            ? 'bg-amberlamp text-obsidian border-amberlamp'
                            : 'bg-obsidian border-hairline text-ash hover:text-amberlamp'
                        }`}
                      >
                        <Crown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onGmAction({ type: 'LYNCH_PLAYER', playerId: p.id })}
                        className={`${chip} bg-obsidian border-crimson/40 hover:bg-crimson-deep hover:border-crimson-deep hover:text-parchment text-crimson-ink`}
                      >
                        Lynch
                      </button>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {/* Phone GMs tap players far below the script; keep the step's primary action under the thumb. */}
      {state.phase === 'NIGHT' && currentNightRole && (
        <div className="sm:hidden fixed inset-x-0 bottom-0 z-30 bg-obsidian/95 border-t border-hairline px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-ash min-w-0 truncate">
              <span className="font-mono text-amberlamp tabular-nums">
                {gm.nightStepIndex + 1}/{gm.nightQueue.length}
              </span>{' '}
              <span className="text-parchment font-medium">{ROLES[currentNightRole].name}</span>
            </p>
            <button
              type="button"
              onClick={nextStep}
              className="h-12 px-5 rounded-xl bg-amberlamp text-obsidian font-semibold text-sm flex items-center gap-1.5 shrink-0"
            >
              {nextLabel}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
