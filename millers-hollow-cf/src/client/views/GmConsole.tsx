import { ArrowRight, Crosshair, Crown, Heart, Moon, Timer, Undo2 } from 'lucide-react';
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

export function GmConsole({
  state,
  displaySeconds,
  onGmAction,
  onUndo,
  onTimerControl,
}: GmConsoleProps) {
  const gm = state.gmState!;
  const players = gm.players.filter((p) => !p.isHost);
  const aliveCount = players.filter((p) => p.alive).length;
  const wolvesAlive = players.filter((p) => p.alive && p.role === 'werewolf').length;
  const currentNightRole = state.phase === 'NIGHT' ? gm.nightQueue[gm.nightStepIndex] : null;
  const pn = gm.pendingNight;

  const getPlayer = (id: string | null) => players.find((p) => p.id === id) ?? null;

  return (
    <div className="space-y-4">
      {/* Top Status & Timer Strip */}
      <div className="bg-slateink border border-hairline rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold uppercase tracking-wider ${
              state.phase === 'NIGHT'
                ? 'bg-plum/20 text-plum border border-plum/40'
                : state.phase === 'DAWN_RESOLVE'
                ? 'bg-crimson/20 text-crimson border border-crimson/40'
                : 'bg-amberlamp/20 text-amberlamp border border-amberlamp/40'
            }`}
          >
            {state.phase === 'NIGHT'
              ? `Night ${state.round}`
              : state.phase === 'DAWN_RESOLVE'
              ? `Dawn ${state.round}`
              : `Day ${state.round}`}
          </span>
          <div className="text-xs text-ash tabular-nums">
            <strong className="text-parchment">{aliveCount}</strong> alive ·{' '}
            <strong className="text-crimson">{wolvesAlive}</strong> wolves
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 bg-obsidian border border-hairline rounded-lg px-2.5 py-1.5">
            <Timer className="w-3.5 h-3.5 text-amberlamp" />
            <span className="font-mono text-sm font-semibold text-parchment tabular-nums">
              {formatClock(displaySeconds)}
            </span>
            <button
              type="button"
              onClick={() => onTimerControl(state.timer.running ? 'PAUSE' : 'START')}
              className="ml-1 px-2 py-0.5 rounded bg-slateink hover:bg-slatehover text-[11px] font-medium text-amberlamp"
            >
              {state.timer.running ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => onTimerControl('START', 60)}
              className="px-1.5 py-0.5 rounded bg-slateink hover:bg-slatehover text-[11px] text-ash hover:text-parchment"
            >
              60s
            </button>
          </div>
          <button
            type="button"
            disabled={gm.undoDepth === 0}
            onClick={onUndo}
            className="h-8 px-2.5 rounded-lg bg-obsidian border border-hairline hover:border-amberlamp/50 disabled:opacity-40 text-xs text-parchment flex items-center gap-1.5 transition"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo {gm.undoDepth > 0 ? `(${gm.undoDepth})` : ''}
          </button>
        </div>
      </div>

      {/* Active Script / Prompt Card */}
      {state.phase === 'NIGHT' && currentNightRole && (() => {
        const role = ROLES[currentNightRole];
        const holders = players.filter((p) => p.role === currentNightRole);
        const allDead = holders.length > 0 && holders.every((p) => !p.alive);
        const isLast = gm.nightStepIndex === gm.nightQueue.length - 1;
        const lg = players.find((p) => p.role === 'little_girl' && p.alive);
        const seerTarget = getPlayer(pn.seerCheckedId);
        const wolfVictim = getPlayer(pn.wolfTargetId);
        const poisonVictim = getPlayer(pn.witchPoisonId);

        return (
          <div className="bg-slateink border border-amberlamp/40 rounded-2xl p-4 sm:p-5 lantern-active">
            <div className="flex items-start gap-4">
              <img
                src={role.img}
                alt={role.name}
                className="w-16 h-21 rounded-lg object-cover border border-hairline shrink-0 hidden sm:block"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-amberlamp">
                      STEP {gm.nightStepIndex + 1}/{gm.nightQueue.length}
                    </span>
                    <h2 className="font-serif text-lg sm:text-xl font-semibold text-parchment">
                      {role.name}
                    </h2>
                    {allDead && (
                      <span className="px-2 py-0.5 rounded bg-crimson/20 border border-crimson/40 text-[10px] font-mono text-crimson uppercase">
                        Dead — Bluff Call
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onGmAction({ type: 'NEXT_NIGHT_STEP' })}
                    className="px-4 py-2 rounded-lg bg-amberlamp text-obsidian font-semibold text-xs hover:brightness-110 transition flex items-center gap-1.5"
                  >
                    {isLast ? 'Reveal Dawn' : 'Next Role'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-sm text-parchment/90 italic mt-2 leading-relaxed">
                  “{role.script}”
                </p>

                {currentNightRole === 'thief' && !allDead && (
                  <div className="mt-3 pt-3 border-t border-hairline flex flex-wrap gap-2">
                    {gm.spareCards.map((c, idx) => (
                      <button
                        key={`${c}-${idx}`}
                        type="button"
                        onClick={() => onGmAction({ type: 'THIEF_SWAP', spareIndex: idx })}
                        className="px-3 py-2 rounded-lg bg-obsidian border border-amberlamp/40 hover:bg-amberlamp/15 text-xs font-medium text-parchment flex items-center gap-2"
                      >
                        <img src={ROLES[c].img} alt={ROLES[c].name} className="w-6 h-8 rounded object-cover" />
                        Take {ROLES[c].name}
                      </button>
                    ))}
                  </div>
                )}

                {currentNightRole === 'seer' && !allDead && seerTarget && (
                  <div className="mt-3 pt-3 border-t border-hairline flex items-center gap-3 bg-obsidian/80 rounded-xl p-2.5 border border-amberlamp/40">
                    <img
                      src={ROLES[seerTarget.role].img}
                      alt={ROLES[seerTarget.role].name}
                      className="w-9 h-12 rounded object-cover"
                    />
                    <div className="text-xs">
                      <div className="text-ash">
                        Seer Vision for <strong className="text-parchment">{seerTarget.name}</strong>:
                      </div>
                      <div
                        className={`font-serif text-base font-semibold ${
                          seerTarget.role === 'werewolf' ? 'text-crimson' : 'text-sage'
                        }`}
                      >
                        {ROLES[seerTarget.role].name} ({ROLES[seerTarget.role].teamLabel})
                      </div>
                    </div>
                  </div>
                )}

                {currentNightRole === 'werewolf' && (
                  <div className="mt-3 pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      Targeted Victim:{' '}
                      <strong className="text-crimson">
                        {wolfVictim ? wolfVictim.name : 'Tap a player below'}
                      </strong>
                    </div>
                    {lg && (
                      <button
                        type="button"
                        onClick={() => onGmAction({ type: 'TOGGLE_LITTLE_GIRL_CAUGHT' })}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition ${
                          pn.littleGirlCaught
                            ? 'bg-crimson text-parchment border-crimson'
                            : 'bg-obsidian border-crimson/40 text-crimson hover:bg-crimson/10'
                        }`}
                      >
                        {pn.littleGirlCaught
                          ? `Little Girl (${lg.name}) Caught!`
                          : `Catch Little Girl (${lg.name})`}
                      </button>
                    )}
                  </div>
                )}

                {currentNightRole === 'witch' && !allDead && (
                  <div className="mt-3 pt-3 border-t border-hairline space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        Werewolf Victim:{' '}
                        <strong className="text-crimson">
                          {wolfVictim ? wolfVictim.name : 'None'}
                        </strong>
                      </div>
                      <button
                        type="button"
                        disabled={gm.witchPotions.healUsed || !wolfVictim}
                        onClick={() => onGmAction({ type: 'WITCH_TOGGLE_HEAL' })}
                        className={`px-3 py-1.5 rounded-lg font-medium transition border ${
                          pn.witchHealed
                            ? 'bg-sage text-obsidian border-sage font-semibold'
                            : 'bg-obsidian border-sage/50 text-sage hover:bg-sage/15 disabled:opacity-35'
                        }`}
                      >
                        {gm.witchPotions.healUsed
                          ? 'Heal Used'
                          : pn.witchHealed
                          ? 'Healing Active ✓'
                          : 'Use Heal Potion'}
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-ash">
                      <span>
                        Poison:{' '}
                        {gm.witchPotions.poisonUsed
                          ? 'Exhausted'
                          : poisonVictim
                          ? `Targeting ${poisonVictim.name}`
                          : 'Tap any alive player below'}
                      </span>
                      {pn.witchPoisonId && (
                        <button
                          type="button"
                          onClick={() => onGmAction({ type: 'WITCH_SET_POISON', playerId: null })}
                          className="text-plum underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {state.phase === 'DAWN_RESOLVE' && gm.pendingResolutions[0] && (() => {
        const res = gm.pendingResolutions[0];
        const actor = getPlayer(res.playerId);
        const isHunter = res.type === 'HUNTER_SHOT';
        return (
          <div className="bg-slateink border border-crimson/60 rounded-2xl p-5 space-y-2">
            <div className="flex items-center gap-2 text-crimson text-xs font-mono uppercase tracking-wider">
              {isHunter ? <Crosshair className="w-4 h-4" /> : <Crown className="w-4 h-4" />}
              Immediate Chain Effect Required
            </div>
            <h2 className="font-serif text-xl font-semibold text-parchment">
              {isHunter
                ? `${actor?.name ?? 'Hunter'} — Final Shot!`
                : `${actor?.name ?? 'Captain'} — Name a Successor`}
            </h2>
            <p className="text-xs text-ash">
              Tap any alive player below to resolve before continuing.
            </p>
          </div>
        );
      })()}

      {state.phase === 'DAY_DEBATE' && (
        <div className="bg-slateink border border-amberlamp/40 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-amberlamp">
                Dawn Report &amp; Town Vote
              </div>
              <h2 className="font-serif text-xl font-semibold text-parchment">
                Day {state.round} Debate
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onGmAction({ type: 'SKIP_VOTE_TO_NIGHT' })}
              className="px-4 py-2 rounded-lg bg-obsidian border border-hairline hover:border-amberlamp/50 text-xs font-medium text-parchment flex items-center gap-1.5"
            >
              <Moon className="w-3.5 h-3.5 text-amberlamp" />
              Tie / No Lynch → Night {state.round + 1}
            </button>
          </div>
          <div className="p-3 rounded-xl bg-obsidian border border-hairline text-xs space-y-1">
            <div className="text-ash uppercase tracking-wider text-[10px] font-semibold">
              Morning Casualties
            </div>
            {state.dawnSummary.length > 0 ? (
              state.dawnSummary.map((line, i) => (
                <div key={i} className="text-crimson font-medium">
                  • {line}
                </div>
              ))
            ) : (
              <div className="text-sage font-medium">• Peaceful night — nobody died!</div>
            )}
          </div>
        </div>
      )}

      {/* GM Player Action Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {players.map((p) => {
          const role = ROLES[p.role];
          const isWolfTarget = state.phase === 'NIGHT' && pn.wolfTargetId === p.id;
          const isPoisonTarget = state.phase === 'NIGHT' && pn.witchPoisonId === p.id;
          const isCupidPick = state.phase === 'NIGHT' && pn.cupidPicked.includes(p.id);
          return (
            <div
              key={p.id}
              className={`bg-slateink border rounded-xl p-3 flex items-center justify-between gap-2.5 ${
                !p.alive
                  ? 'border-hairline/50 opacity-50'
                  : isWolfTarget
                  ? 'border-crimson bg-crimson/5'
                  : isPoisonTarget
                  ? 'border-plum bg-plum/5'
                  : 'border-hairline'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={role.img}
                  alt={role.name}
                  className={`w-10 h-13 rounded-md object-cover border border-hairline shrink-0 ${
                    !p.alive ? 'grayscale' : ''
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`font-medium text-sm truncate ${
                        !p.alive ? 'line-through text-ash' : 'text-parchment'
                      }`}
                    >
                      {p.name}
                    </span>
                    {p.isCaptain && <Crown className="w-3.5 h-3.5 text-amberlamp shrink-0" />}
                    {p.loverId && <Heart className="w-3.5 h-3.5 text-plum shrink-0" />}
                  </div>
                  <div className={`text-[11px] truncate ${p.role === 'werewolf' ? 'text-crimson' : 'text-ash'}`}>
                    {role.name}
                    {!p.alive ? ' · Dead' : ''}
                  </div>
                </div>
              </div>

              {p.alive && (
                <div className="shrink-0">
                  {state.phase === 'NIGHT' && currentNightRole === 'cupid' && (
                    <button
                      type="button"
                      onClick={() => onGmAction({ type: 'CUPID_TOGGLE', playerId: p.id })}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border ${
                        isCupidPick
                          ? 'bg-plum text-parchment border-plum'
                          : 'bg-obsidian border-hairline hover:border-plum text-parchment'
                      }`}
                    >
                      {isCupidPick ? 'Linked ♥' : 'Link'}
                    </button>
                  )}
                  {state.phase === 'NIGHT' && currentNightRole === 'seer' && (
                    <button
                      type="button"
                      onClick={() => onGmAction({ type: 'SEER_INSPECT', playerId: p.id })}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-obsidian border border-amberlamp/40 hover:bg-amberlamp/15 text-amberlamp"
                    >
                      Inspect
                    </button>
                  )}
                  {state.phase === 'NIGHT' && currentNightRole === 'werewolf' && (
                    <button
                      type="button"
                      onClick={() => onGmAction({ type: 'WOLF_TARGET', playerId: p.id })}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border ${
                        isWolfTarget
                          ? 'bg-crimson text-parchment border-crimson'
                          : 'bg-obsidian border-crimson/40 hover:bg-crimson/15 text-crimson'
                      }`}
                    >
                      {isWolfTarget ? 'Target ✓' : 'Target'}
                    </button>
                  )}
                  {state.phase === 'NIGHT' &&
                    currentNightRole === 'witch' &&
                    !gm.witchPotions.poisonUsed && (
                      <button
                        type="button"
                        onClick={() => onGmAction({ type: 'WITCH_SET_POISON', playerId: p.id })}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border ${
                          isPoisonTarget
                            ? 'bg-plum text-parchment border-plum'
                            : 'bg-obsidian border-plum/40 hover:bg-plum/15 text-plum'
                        }`}
                      >
                        {isPoisonTarget ? 'Poison ✓' : 'Poison'}
                      </button>
                    )}
                  {state.phase === 'DAWN_RESOLVE' && gm.pendingResolutions[0] && (
                    <button
                      type="button"
                      onClick={() => onGmAction({ type: 'RESOLVE_CHAIN', targetId: p.id })}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-crimson text-parchment"
                    >
                      {gm.pendingResolutions[0].type === 'HUNTER_SHOT' ? 'Shoot' : 'Make Captain'}
                    </button>
                  )}
                  {state.phase === 'DAY_DEBATE' && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onGmAction({ type: 'TOGGLE_CAPTAIN', playerId: p.id })}
                        title="Toggle Captain (2x vote)"
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
                          p.isCaptain
                            ? 'bg-amberlamp text-obsidian border-amberlamp'
                            : 'bg-obsidian border-hairline text-ash hover:text-amberlamp'
                        }`}
                      >
                        <Crown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onGmAction({ type: 'LYNCH_PLAYER', playerId: p.id })}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-obsidian border border-crimson/40 hover:bg-crimson hover:text-parchment text-crimson transition"
                      >
                        Lynch
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
