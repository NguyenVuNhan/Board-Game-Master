import { Crown, Heart, PawPrint, Timer } from 'lucide-react';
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
  if (!me) return null;

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold uppercase ${
              state.phase === 'NIGHT'
                ? 'bg-plum/20 text-plum border border-plum/40'
                : 'bg-amberlamp/20 text-amberlamp border border-amberlamp/40'
            }`}
          >
            {state.phase === 'NIGHT'
              ? `Night ${state.round} · Eyes Closed`
              : `Day ${state.round} · Debate`}
          </span>
          {!me.alive && (
            <span className="px-2 py-0.5 rounded bg-crimson/20 text-crimson text-xs font-medium">
              Eliminated (Stay Silent)
            </span>
          )}
        </div>
        <div className="font-mono text-xs text-parchment tabular-nums flex items-center gap-1">
          <Timer className="w-3.5 h-3.5 text-amberlamp" />
          <span>{formatClock(displaySeconds)}</span>
        </div>
      </div>

      <HoldRevealCard playerName={me.name} roleId={me.role} onExplainRole={onExplainRole} />

      {(pv.fellowWolves.length > 0 || pv.loverPartner) && (
        <div className="bg-slateink border border-hairline rounded-xl p-3.5 space-y-2 text-xs">
          {pv.fellowWolves.length > 0 && (
            <div className="flex items-center gap-2 text-crimson">
              <PawPrint className="w-4 h-4 shrink-0" />
              <span>
                Fellow Werewolves:{' '}
                <strong className="text-parchment">{pv.fellowWolves.join(', ')}</strong>
              </span>
            </div>
          )}
          {pv.loverPartner && (
            <div className="flex items-center gap-2 text-plum">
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
          <h3 className="text-xs uppercase tracking-wider text-ash font-semibold">Village Status</h3>
          <span className="text-[11px] text-ash">Alive roles stay hidden</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {pv.roster.map((p) => (
            <div
              key={p.id}
              className={`px-3 py-2 rounded-lg bg-obsidian border border-hairline flex items-center justify-between gap-2 ${
                !p.alive ? 'opacity-60' : ''
              }`}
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
                  className={`text-[10px] ${
                    p.revealedRole === 'werewolf' ? 'text-crimson' : 'text-ash'
                  }`}
                >
                  {p.revealedRole ? ROLES[p.revealedRole].name : 'Alive'}
                </div>
              </div>
              {p.isCaptain && <Crown className="w-3.5 h-3.5 text-amberlamp shrink-0" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
