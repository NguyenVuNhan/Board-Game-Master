import { useState } from 'react';
import { Crown, Minus, Plus, RotateCcw } from 'lucide-react';
import type { Player } from '../../shared/types';
import { useT } from '../lib/i18n';

interface VoteCounterProps {
  /** Living players: each can receive votes and each casts one. */
  players: Player[];
  onLynch: (player: Player) => void;
  onNobodyOut: () => void;
  /** A living Scapegoat takes the blame for a tie. */
  scapegoat?: Player | null;
  /** The Raven's mark: two votes against this player before any hand is raised. */
  ravenMarkId?: string | null;
  onScapegoat?: () => void;
}

/**
 * A tally for the show of hands. The Captain's vote counts double, so it is entered apart:
 * count everyone else's hands, then tap the crown on whoever the Captain chose.
 */
export function VoteCounter({ players, onLynch, onNobodyOut, scapegoat, onScapegoat, ravenMarkId }: VoteCounterProps) {
  const { t } = useT();
  const [votes, setVotes] = useState<Record<string, number>>({});
  const [captainPick, setCaptainPick] = useState<string | null>(null);
  const captain = players.find((p) => p.isCaptain) ?? null;
  // A spared Village Idiot has lost their vote.
  const handsAvailable = players.filter((p) => !p.revealed).length - (captain ? 1 : 0);

  const tally = (id: string) => (votes[id] ?? 0) + (captainPick === id ? 2 : 0) + (ravenMarkId === id ? 2 : 0);
  const handsCounted = players.reduce((n, p) => n + (votes[p.id] ?? 0), 0);
  const bump = (id: string, by: number) =>
    setVotes((v) => {
      const now = Math.max(0, (v[id] ?? 0) + by);
      // Nobody can raise more hands than there are voters.
      if (by > 0 && handsCounted >= handsAvailable) return v;
      return { ...v, [id]: now };
    });

  const top = Math.max(0, ...players.map((p) => tally(p.id)));
  const leaders = top > 0 ? players.filter((p) => tally(p.id) === top) : [];
  const tiedNames = leaders.map((p) => p.name).join(` ${t('and')} `);
  const reset = () => {
    setVotes({});
    setCaptainPick(null);
  };

  return (
    <section aria-labelledby="vote-heading" className="bg-surface border border-transparent rounded-3xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="vote-heading" className="font-display text-lg font-bold text-ink">
          {t('Count the vote')}
        </h2>
        <button
          type="button"
          onClick={reset}
          disabled={handsCounted === 0 && !captainPick}
          className="h-9 px-2.5 rounded-xl text-sm text-muted hover:text-ink disabled:opacity-40 flex items-center gap-1.5"
        >
          <RotateCcw aria-hidden="true" className="w-3.5 h-3.5" />
          {t('Clear')}
        </button>
      </div>
      <p className="text-sm text-muted">
        {captain
          ? t("Count every raised hand except {name}'s, then tap the crown on the Captain's choice: it counts twice.", {
              name: captain.name,
            })
          : t('Ask who votes for whom and count the raised hands.')}
      </p>

      <ul className="divide-y divide-line">
        {players.map((p) => {
          const n = tally(p.id);
          const leading = n > 0 && n === top;
          return (
            <li key={p.id} className="flex items-center justify-between gap-2 py-1.5">
              <span className={`text-sm truncate ${leading ? 'text-danger-ink font-semibold' : 'text-ink'}`}>
                {p.name}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {captain && (
                  <button
                    type="button"
                    aria-pressed={captainPick === p.id}
                    aria-label={t('{captain} votes for {name}', { captain: captain.name, name: p.name })}
                    onClick={() => setCaptainPick((c) => (c === p.id ? null : p.id))}
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center ${
                      captainPick === p.id
                        ? 'bg-accent text-white border-accent'
                        : 'bg-raised border-transparent text-muted hover:text-accent-ink'
                    }`}
                  >
                    <Crown className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label={t('One vote fewer for {name}', { name: p.name })}
                  disabled={!votes[p.id]}
                  onClick={() => bump(p.id, -1)}
                  className="w-10 h-10 rounded-xl bg-raised border border-transparent text-ink flex items-center justify-center disabled:text-muted disabled:cursor-not-allowed"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span
                  aria-label={
                    n === 1
                      ? t('{name}: {count} vote', { name: p.name, count: n })
                      : t('{name}: {count} votes', { name: p.name, count: n })
                  }
                  className="w-8 text-center tabular-nums font-semibold text-ink tabular-nums"
                >
                  {n}
                </span>
                <button
                  type="button"
                  aria-label={t('One vote more for {name}', { name: p.name })}
                  disabled={handsCounted >= handsAvailable}
                  onClick={() => bump(p.id, 1)}
                  className="w-10 h-10 rounded-xl bg-raised border border-transparent text-ink flex items-center justify-center disabled:text-muted disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <div aria-live="polite" className="pt-1 space-y-2">
        <p className="text-sm text-muted tabular-nums">
          {t('{counted} of {available} hands counted', { counted: handsCounted, available: handsAvailable })}
          {captain && (
            <>
              {' · '}
              {captainPick ? t('Captain voted') : t('Captain not yet')}
            </>
          )}
        </p>
        {leaders.length === 0 && (
          <button
            type="button"
            onClick={onNobodyOut}
            className="w-full h-11 rounded-2xl bg-raised hover:bg-line text-sm font-semibold text-ink transition"
          >
            {t('Nobody is out')}
          </button>
        )}
        {leaders.length === 1 && (
          <button
            type="button"
            onClick={() => onLynch(leaders[0])}
            className="w-full h-11 rounded-2xl bg-danger-deep text-ink text-sm font-semibold"
          >
            {t('{name} has the most votes: Lynch', { name: leaders[0].name })}
          </button>
        )}
        {leaders.length > 1 && (
          <div className="space-y-2">
            <p className="text-sm text-accent-ink">
              {scapegoat
                ? t('Tie between {names}. {scapegoat} is the Scapegoat and takes the blame.', {
                    names: tiedNames,
                    scapegoat: scapegoat.name,
                  })
                : t(
                    'Tie between {names}. By the base rules nobody is out. If your table lets the Captain break ties, lynch their choice.',
                    { names: tiedNames }
                  )}
            </p>
            <div className="flex flex-wrap gap-2">
              {scapegoat && onScapegoat && (
                <button
                  type="button"
                  onClick={onScapegoat}
                  className="h-10 px-3 rounded-xl bg-danger-deep text-sm font-semibold text-ink"
                >
                  {t('Eliminate the Scapegoat')}
                </button>
              )}
              <button
                type="button"
                onClick={onNobodyOut}
                className="h-10 px-3 rounded-xl bg-raised border border-transparent text-sm text-ink"
              >
                {t('Nobody is out')}
              </button>
              {leaders.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onLynch(p)}
                  className="h-10 px-3 rounded-xl bg-danger/15 border border-transparent text-sm text-danger-ink hover:bg-danger/25"
                >
                  {t('Lynch {name}', { name: p.name })}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
