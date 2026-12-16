import { useState } from 'react';
import { Crown, Minus, Plus, RotateCcw } from 'lucide-react';
import type { Player, TableRules } from '../../shared/types';
import { computeVoteState } from '../../shared/votes';
import { useT } from '../lib/i18n';

interface VoteCounterProps {
  /** Living players: each can receive votes and each casts one. */
  players: Player[];
  onLynch: (player: Player) => void;
  onNobodyOut: (reason: 'tie' | 'skip') => void;
  /** A living Scapegoat takes the blame for a tie. */
  scapegoat?: Player | null;
  /** The Raven's mark: two votes against this player before any hand is raised. */
  ravenMarkId?: string | null;
  onScapegoat?: () => void;
  tieVote?: NonNullable<TableRules['tieVote']>;
  allowNoLynch?: boolean;
  captainVoteWeight?: NonNullable<TableRules['captainVoteWeight']>;
  /** Living player ids allowed to vote today (Scapegoat rule), or null if unrestricted. */
  scapegoatVoters?: string[] | null;
}

/**
 * A tally for the show of hands. The Captain's vote is entered apart:
 * count everyone else's hands, then tap the crown on whoever the Captain chose.
 */
export function VoteCounter({
  players,
  onLynch,
  onNobodyOut,
  scapegoat,
  onScapegoat,
  ravenMarkId,
  tieVote = 'nobody',
  allowNoLynch = true,
  captainVoteWeight = 2,
  scapegoatVoters = null,
}: VoteCounterProps) {
  const { t } = useT();
  const [votes, setVotes] = useState<Record<string, number>>({});
  const [captainPick, setCaptainPick] = useState<string | null>(null);
  const [revoteIds, setRevoteIds] = useState<string[] | null>(null);

  const { candidates, votingCaptain, handsAvailable, handsCounted, tallies, top, outcome } = computeVoteState({
    players,
    votes,
    captainPick,
    ravenMarkId,
    scapegoat,
    scapegoatVoters,
    revoteIds,
    tieVote,
    captainVoteWeight,
  });

  const bump = (id: string, by: number) =>
    setVotes((v) => {
      const now = Math.max(0, (v[id] ?? 0) + by);
      // Nobody can raise more hands than there are voters.
      if (by > 0 && handsCounted >= handsAvailable) return v;
      return { ...v, [id]: now };
    });

  const joinNames = (list: Player[]) => list.map((p) => p.name).join(` ${t('and')} `);
  const reset = () => {
    setVotes({});
    setCaptainPick(null);
    setRevoteIds(null);
  };
  const startRevote = (tied: Player[]) => {
    setRevoteIds(tied.map((p) => p.id));
    setVotes({});
    setCaptainPick(null);
  };

  const allowedVoters = scapegoatVoters
    ? players.filter((p) => !p.revealed && scapegoatVoters.includes(p.id))
    : null;

  return (
    <section aria-labelledby="vote-heading" className="bg-surface border border-transparent rounded-3xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="vote-heading" className="font-display text-lg font-bold text-ink">
          {t('Count the vote')}
        </h2>
        <button
          type="button"
          onClick={reset}
          disabled={handsCounted === 0 && !captainPick && !revoteIds}
          className="h-9 px-2.5 rounded-xl text-sm text-muted hover:text-ink disabled:opacity-40 flex items-center gap-1.5"
        >
          <RotateCcw aria-hidden="true" className="w-3.5 h-3.5" />
          {t('Clear')}
        </button>
      </div>
      {revoteIds && (
        <p className="text-sm text-accent-ink">
          {t('Revote between {names}. A second tie means nobody is out.', { names: joinNames(candidates) })}
        </p>
      )}
      {allowedVoters && (
        <p className="text-sm text-accent-ink">
          {allowedVoters.length === 0
            ? t('Nobody left may vote today (chosen by the Scapegoat).')
            : t('Only {names} may vote today.', { names: allowedVoters.map((p) => p.name).join(', ') })}
        </p>
      )}
      <p className="text-sm text-muted">
        {votingCaptain
          ? captainVoteWeight === 2
            ? t("Count every raised hand except {name}'s, then tap the crown on the Captain's choice: it counts twice.", {
                name: votingCaptain.name,
              })
            : captainVoteWeight === 1.5
              ? t(
                  "Count every raised hand except {name}'s, then tap the crown on the Captain's choice: it counts 1.5 votes.",
                  { name: votingCaptain.name }
                )
              : t(
                  "Count every raised hand except {name}'s, then tap the crown on the Captain's choice: it counts 1 vote and breaks ties.",
                  { name: votingCaptain.name }
                )
          : t('Ask who votes for whom and count the raised hands.')}
      </p>

      <ul className="divide-y divide-line">
        {candidates.map((p) => {
          const n = tallies[p.id] ?? 0;
          const leading = outcome.kind === 'winner' ? outcome.winner.id === p.id : n > 0 && n === top;
          return (
            <li key={p.id} className="flex items-center justify-between gap-2 py-1.5">
              <span className={`text-sm truncate ${leading ? 'text-danger-ink font-semibold' : 'text-ink'}`}>
                {p.name}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {votingCaptain && (
                  <button
                    type="button"
                    aria-pressed={captainPick === p.id}
                    aria-label={t('{captain} votes for {name}', { captain: votingCaptain.name, name: p.name })}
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
          {votingCaptain && (
            <>
              {' · '}
              {captainPick ? t('Captain voted') : t('Captain not yet')}
            </>
          )}
        </p>

        {outcome.kind === 'none' && allowedVoters && handsAvailable === 0 && !votingCaptain && (
          <button
            type="button"
            onClick={() => onNobodyOut('tie')}
            className="w-full h-11 rounded-2xl bg-accent text-white text-sm font-semibold"
          >
            {t('Nobody is out')}
          </button>
        )}

        {outcome.kind === 'none' && allowNoLynch && !(allowedVoters && handsAvailable === 0 && !votingCaptain) && (
          <button
            type="button"
            onClick={() => onNobodyOut('skip')}
            className="h-10 px-3 rounded-xl bg-raised border border-transparent hover:border-accent/50 text-sm text-ink"
          >
            {t('The village spares everyone')}
          </button>
        )}

        {/* No hands raised: the GM can still close the day with nobody out. */}
        {outcome.kind === 'none' &&
          handsCounted === 0 &&
          !captainPick &&
          !(allowedVoters && handsAvailable === 0 && !votingCaptain) && (
            <button
              type="button"
              onClick={() => onNobodyOut('tie')}
              className="w-full h-11 rounded-2xl bg-raised hover:bg-line text-sm font-semibold text-ink transition"
            >
              {t('Nobody is out')}
            </button>
          )}

        {outcome.kind === 'winner' && (
          <div className="space-y-2">
            {outcome.brokenByCaptain && votingCaptain && (
              <p className="text-sm text-accent-ink">
                {t("Tied at {count}; {captain}'s vote breaks the tie.", { count: top, captain: votingCaptain.name })}
              </p>
            )}
            <button
              type="button"
              onClick={() => onLynch(outcome.winner)}
              className="w-full h-11 rounded-2xl bg-danger-deep text-ink text-sm font-semibold"
            >
              {t('{name} has the most votes: Lynch', { name: outcome.winner.name })}
            </button>
          </div>
        )}

        {outcome.kind === 'scapegoat' && (
          <div className="space-y-2">
            <p className="text-sm text-accent-ink">
              {t('Tie between {names}. {scapegoat} is the Scapegoat and takes the blame.', {
                names: joinNames(outcome.tied),
                scapegoat: outcome.scapegoat.name,
              })}
            </p>
            <div className="flex flex-wrap gap-2">
              {onScapegoat && (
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
                onClick={() => onNobodyOut('tie')}
                className="h-10 px-3 rounded-xl bg-raised border border-transparent text-sm text-ink"
              >
                {t('Nobody is out')}
              </button>
              {outcome.tied.map((p) => (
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

        {outcome.kind === 'revote' && (
          <div className="space-y-2">
            <p className="text-sm text-accent-ink">
              {t('Tie between {names}. Hold one revote between the tied players.', {
                names: joinNames(outcome.tied),
              })}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => startRevote(outcome.tied)}
                className="h-10 px-3 rounded-xl bg-accent text-white text-sm font-semibold"
              >
                {t('Revote between the tied')}
              </button>
              <button
                type="button"
                onClick={() => onNobodyOut('tie')}
                className="h-10 px-3 rounded-xl bg-raised border border-transparent text-sm text-ink"
              >
                {t('Nobody is out')}
              </button>
            </div>
          </div>
        )}

        {outcome.kind === 'captain' && (
          <div className="space-y-2">
            <p className="text-sm text-accent-ink">
              {t('Tie between {names}. Ask {captain} (the Captain) to choose who is eliminated.', {
                names: joinNames(outcome.tied),
                captain: outcome.captain.name,
              })}
            </p>
            <div className="flex flex-wrap gap-2">
              {outcome.tied.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onLynch(p)}
                  className="h-10 px-3 rounded-xl bg-danger-deep text-sm font-semibold text-ink"
                >
                  {t('Lynch {name}', { name: p.name })}
                </button>
              ))}
            </div>
          </div>
        )}

        {outcome.kind === 'nobody' && (
          <div className="space-y-2">
            <p className="text-sm text-accent-ink">
              {outcome.secondTie
                ? t('Second tie between {names}. Nobody is out.', { names: joinNames(outcome.tied) })
                : outcome.noCaptain
                  ? t('Tie between {names}. There is no Captain to break the tie, so nobody is out.', {
                      names: joinNames(outcome.tied),
                    })
                  : captainVoteWeight === 1 && votingCaptain
                    ? t('Tie between {names}. {captain} (the Captain) breaks ties — lynch their choice, or nobody is out.', {
                        names: joinNames(outcome.tied),
                        captain: votingCaptain.name,
                      })
                    : t(
                        'Tie between {names}. By the base rules nobody is out. If your table lets the Captain break ties, lynch their choice.',
                        { names: joinNames(outcome.tied) }
                      )}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNobodyOut('tie')}
                className={`h-10 px-3 rounded-lg text-sm ${
                  outcome.secondTie || outcome.noCaptain
                    ? 'bg-accent text-white font-semibold'
                    : 'bg-raised border border-transparent text-ink'
                }`}
              >
                {t('Nobody is out')}
              </button>
              {!outcome.secondTie &&
                !outcome.noCaptain &&
                outcome.tied.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onLynch(p)}
                    className="h-10 px-3 rounded-xl bg-raised border border-danger/40 text-sm text-danger-ink"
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
