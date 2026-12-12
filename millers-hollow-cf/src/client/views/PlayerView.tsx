import { Crown, Heart, PawPrint, Skull, Timer } from 'lucide-react';
import { ROLES } from '../../shared/roles';
import type { ProjectedRoomState, RoleId } from '../../shared/types';
import { HoldRevealCard } from '../components/HoldRevealCard';

interface PlayerViewProps {
  state: ProjectedRoomState;
  displaySeconds: number;
  onExplainRole: (roleId: RoleId) => void;
}

function formatClock(totalSec: number) {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function PlayerView({ state, displaySeconds, onExplainRole }: PlayerViewProps) {
  const pv = state.playerView!;
  const me = pv.me;
  if (!me) {
    return (
      <div role="alert" className="max-w-sm mx-auto mt-16 bg-slateink border border-crimson/50 rounded-2xl p-6 text-center text-sm text-parchment">
        You're not seated in this game. The Game Master may have removed you before the deal.
      </div>
    );
  }
  const phaseLabel =
    state.phase === 'NIGHT'
      ? `Night ${state.round} · Eyes closed`
      : state.phase === 'DAWN_RESOLVE'
      ? `${state.chainOrigin === 'DAY' ? 'Day' : 'Dawn'} ${state.round} · Hold on`
      : `Day ${state.round} · Debate`;

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-2 flex-wrap px-1">
        <div className="flex items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold uppercase ${
              state.phase === 'NIGHT'
                ? 'bg-plum/20 text-plum-ink border border-plum/40'
                : state.phase === 'DAWN_RESOLVE'
                ? 'bg-crimson/20 text-crimson-ink border border-crimson/40'
                : 'bg-amberlamp/20 text-amberlamp border border-amberlamp/40'
            }`}
          >
            {phaseLabel}
          </span>
          {!me.alive && (
            <span className="px-2 py-0.5 rounded bg-crimson/20 text-crimson-ink text-xs font-medium">
              Eliminated · stay silent
            </span>
          )}
        </div>
        <div className="font-mono text-xs text-parchment tabular-nums flex items-center gap-1">
          <Timer aria-hidden="true" className="w-3.5 h-3.5 text-amberlamp" />
          <span role="timer" aria-label="Debate timer">{formatClock(displaySeconds)}</span>
        </div>
      </div>

      {(state.phase === 'DAY_DEBATE' || (state.phase === 'DAWN_RESOLVE' && state.chainOrigin !== 'DAY')) && (
        <section aria-labelledby="last-night" className="bg-slateink border border-hairline rounded-xl p-3.5 space-y-1.5">
          <h2 id="last-night" className="text-xs font-semibold text-ash">
            Last night
          </h2>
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
        </section>
      )}

      <HoldRevealCard playerName={me.name} roleId={me.role} onExplainRole={onExplainRole} />

      {(pv.fellowWolves.length > 0 || pv.loverPartner) && (
        <div className="bg-slateink border border-hairline rounded-xl p-3.5 space-y-2 text-xs">
          {pv.fellowWolves.length > 0 && (
            <div className="flex items-center gap-2 text-crimson-ink">
              <PawPrint className="w-4 h-4 shrink-0" />
              <span>
                Fellow Werewolves:{' '}
                <strong className="text-parchment">{pv.fellowWolves.join(', ')}</strong>
              </span>
            </div>
          )}
          {pv.loverPartner && (
            <div className="flex items-center gap-2 text-plum-ink">
              <Heart className="w-4 h-4 shrink-0" />
              <span>
                Bound in Love with: <strong className="text-parchment">{pv.loverPartner}</strong>
              </span>
            </div>
          )}
        </div>
      )}

      <div className="bg-slateink border border-hairline rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs uppercase tracking-wider text-ash font-semibold">Village</h2>
          <span className="text-[11px] text-ash">Alive roles stay hidden</span>
        </div>
        <ul className="grid grid-cols-2 gap-1.5">
          {pv.roster.map((p) => (
            <li
              key={p.id}
              className="px-3 py-2 rounded-lg bg-obsidian flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div
                  className={`text-xs font-medium truncate ${
                    !p.alive ? 'line-through text-ash' : 'text-parchment'
                  }`}
                >
                  {p.name}
                </div>
                <div
                  className={`text-[11px] ${
                    p.revealedRole === 'werewolf' ? 'text-crimson-ink' : 'text-ash'
                  }`}
                >
                  {p.revealedRole ? `${ROLES[p.revealedRole].name} · dead` : 'Alive'}
                </div>
              </div>
              {p.isCaptain && <Crown aria-label="Captain" className="w-3.5 h-3.5 text-amberlamp shrink-0" />}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
