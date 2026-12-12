import { Trophy } from 'lucide-react';
import { ROLES } from '../../shared/roles';
import type { GmAction, ProjectedRoomState } from '../../shared/types';

interface ChronicleViewProps {
  state: ProjectedRoomState;
  onGmAction: (action: GmAction) => void;
}

export function ChronicleView({ state, onGmAction }: ChronicleViewProps) {
  const winner = state.winner!;
  const cast = state.isHostView
    ? (state.gmState?.players ?? []).filter((p) => !p.isHost).map((p) => ({
        id: p.id,
        name: p.name,
        alive: p.alive,
        role: p.role,
      }))
    : (state.playerView?.roster ?? []).map((p) => ({
        id: p.id,
        name: p.name,
        alive: p.alive,
        role: p.revealedRole ?? 'villager',
      }));

  const chronicle = state.isHostView
    ? state.gmState?.chronicle ?? []
    : state.playerView?.chronicle ?? [];

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="bg-slateink border border-amberlamp/50 rounded-2xl p-6 text-center space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amberlamp/20 text-amberlamp text-xs font-mono uppercase tracking-wider">
          <Trophy className="w-3.5 h-3.5" />
          Game Complete
        </div>
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-parchment">{winner.title}</h2>
        <p className="text-sm text-ash">{winner.reason}</p>
        {state.isHostView && (
          <div className="pt-2 flex justify-center gap-2.5">
            <button
              type="button"
              onClick={() => onGmAction({ type: 'START_GAME' })}
              className="px-4 py-2.5 rounded-xl bg-amberlamp text-obsidian font-semibold text-xs hover:brightness-110 transition"
            >
              Play Again (Same Group)
            </button>
            <button
              type="button"
              onClick={() => onGmAction({ type: 'RESET_TO_LOBBY' })}
              className="px-4 py-2.5 rounded-xl bg-obsidian border border-hairline text-parchment text-xs font-medium hover:border-amberlamp/50 transition"
            >
              Back to Lobby
            </button>
          </div>
        )}
      </div>

      <div className="bg-slateink border border-hairline rounded-2xl p-5 space-y-3">
        <h3 className="text-xs uppercase tracking-wider text-ash font-semibold">Final Role Reveal</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {cast.map((p) => (
            <div key={p.id} className="bg-obsidian border border-hairline rounded-xl p-2 text-center space-y-1.5">
              <img
                src={ROLES[p.role].img}
                alt={ROLES[p.role].name}
                className={`w-full aspect-[3/4] rounded-lg object-cover ${
                  !p.alive ? 'opacity-50 grayscale' : ''
                }`}
              />
              <div className="text-xs font-medium text-parchment truncate">{p.name}</div>
              <div className={`text-[10px] ${p.role === 'werewolf' ? 'text-crimson' : 'text-amberlamp'}`}>
                {ROLES[p.role].name}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-slateink border border-hairline rounded-2xl p-5 space-y-3">
        <h3 className="text-xs uppercase tracking-wider text-ash font-semibold">Game Chronicle</h3>
        <ol className="space-y-2 text-xs">
          {chronicle.map((ev, i) => (
            <li
              key={i}
              className="flex items-start gap-2.5 pb-2 border-b border-hairline/60 last:border-0 last:pb-0"
            >
              <span className="px-1.5 py-0.5 rounded bg-obsidian border border-hairline font-mono text-[10px] text-amberlamp shrink-0">
                R{ev.round} · {ev.phase}
              </span>
              <span className="text-parchment/90 leading-relaxed">{ev.text}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
