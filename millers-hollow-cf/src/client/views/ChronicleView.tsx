import { Trophy } from 'lucide-react';
import { ROLES } from '../../shared/roles';
import type { GmAction, ProjectedRoomState } from '../../shared/types';

interface ChronicleViewProps {
  state: ProjectedRoomState;
  onGmAction: (action: GmAction) => void;
}

const PHASE_LABEL: Record<string, string> = {
  SETUP: 'Deal',
  NIGHT: 'Night',
  DAWN_RESOLVE: 'Dawn',
  DAY: 'Day',
  DAY_DEBATE: 'Day',
};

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
        <Trophy aria-hidden="true" className="w-7 h-7 text-amberlamp mx-auto" />
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-parchment">{winner.title}</h1>
        <p className="text-sm text-ash">{winner.reason}</p>
        {!state.isHostView && (
          <p className="text-xs text-ash pt-1">The Game Master can start another round from their device.</p>
        )}
        {state.isHostView && (
          <div className="pt-2 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => onGmAction({ type: 'START_GAME' })}
              className="h-11 px-4 rounded-xl bg-amberlamp text-obsidian font-semibold text-xs hover:brightness-110 transition"
            >
              Play Again (Same Group)
            </button>
            <button
              type="button"
              onClick={() => onGmAction({ type: 'RESET_TO_LOBBY' })}
              className="h-11 px-4 rounded-xl bg-obsidian border border-hairline text-parchment text-xs font-medium hover:border-amberlamp/50 transition"
            >
              Back to Lobby
            </button>
          </div>
        )}
      </div>

      <div className="bg-slateink border border-hairline rounded-2xl p-5 space-y-3">
        <h2 className="text-xs uppercase tracking-wider text-ash font-semibold">Final Role Reveal</h2>
        <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {cast.map((p) => (
            <li key={p.id} className="text-center space-y-1.5">
              <img
                src={ROLES[p.role].img}
                alt=""
                className={`w-full aspect-[3/4] rounded-lg object-cover border border-hairline ${
                  !p.alive ? 'grayscale brightness-50' : ''
                }`}
              />
              <div className={`text-sm font-medium truncate ${p.alive ? 'text-parchment' : 'text-ash line-through'}`}>
                {p.name}
              </div>
              <div className={`text-[11px] ${p.role === 'werewolf' ? 'text-crimson-ink' : 'text-amberlamp'}`}>
                {ROLES[p.role].name}
                {!p.alive && <span className="text-ash"> · dead</span>}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="bg-slateink border border-hairline rounded-2xl p-5 space-y-3">
        <h2 className="text-xs uppercase tracking-wider text-ash font-semibold">Game Chronicle</h2>
        <ol className="space-y-2 text-xs">
          {chronicle.map((ev, i) => (
            <li
              key={i}
              className="flex items-start gap-2.5 pb-2 border-b border-hairline/60 last:border-0 last:pb-0"
            >
              <span className="px-1.5 py-0.5 rounded bg-obsidian font-mono text-[11px] text-amberlamp shrink-0 tabular-nums">
                {PHASE_LABEL[ev.phase] ?? 'Round'} {ev.round}
              </span>
              <span className="text-parchment/90 leading-relaxed">{ev.text}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
