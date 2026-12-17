import { Check } from 'lucide-react';
import type { MyTurn, PlayerAction } from '../../shared/types';
import { useT } from '../lib/i18n';

interface DayBallotProps {
  turn: Extract<MyTurn, { kind: 'ballot' }>;
  onAction: (a: PlayerAction) => void;
}

export function DayBallot({ turn, onAction }: DayBallotProps) {
  const { t } = useT();

  const heading =
    turn.vote === 'captain'
      ? t('Elect the Captain')
      : turn.vote === 'captainTieBreak'
        ? t('Break the tie, Captain')
        : t('Who should leave the village?');

  if (!turn.canVote) {
    return (
      <section aria-labelledby="day-ballot-heading" className="bg-surface rounded-3xl p-5 space-y-2">
        <h2 id="day-ballot-heading" className="font-display text-xl font-extrabold text-ink">
          {heading}
        </h2>
        <p className="text-sm text-muted">{t('You cannot vote this time.')}</p>
      </section>
    );
  }

  const playerCandidates = turn.candidates.filter((c) => c.id !== 'none');
  const hasNone = turn.candidates.some((c) => c.id === 'none');

  const sendBallot = (targetId: string) => {
    onAction({ type: 'BALLOT', seq: turn.seq, targetId });
  };

  return (
    <section
      aria-labelledby="day-ballot-heading"
      className="bg-surface border-2 border-accent/60 rounded-3xl p-5 space-y-4"
    >
      <h2 id="day-ballot-heading" className="font-display text-xl font-extrabold text-ink">
        {heading}
      </h2>

      {playerCandidates.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5">
          {playerCandidates.map((candidate) => {
            const selected = turn.mine === candidate.id;
            return (
              <button
                key={candidate.id}
                type="button"
                aria-pressed={selected}
                onClick={() => sendBallot(candidate.id)}
                className={`min-h-12 px-3.5 py-2.5 rounded-2xl border text-sm text-left flex items-center justify-between gap-2 transition ${
                  selected
                    ? 'bg-accent/20 border-accent text-ink font-semibold'
                    : 'bg-raised border-transparent text-ink hover:bg-line'
                }`}
              >
                <span className="truncate">{candidate.name}</span>
                {selected && <Check aria-hidden="true" className="w-4 h-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}

      {hasNone && (
        <button
          type="button"
          aria-pressed={turn.mine === 'none'}
          onClick={() => sendBallot('none')}
          className={`w-full min-h-11 px-4 rounded-2xl border text-sm font-medium flex items-center justify-center gap-2 transition ${
            turn.mine === 'none'
              ? 'bg-accent/20 border-accent text-ink font-semibold'
              : 'bg-raised border-transparent text-muted hover:text-ink hover:bg-line'
          }`}
        >
          <span>{t('Spare everyone')}</span>
          {turn.mine === 'none' && <Check aria-hidden="true" className="w-4 h-4 shrink-0" />}
        </button>
      )}

      {turn.mine !== null && (
        <p role="status" className="text-xs font-medium text-accent-ink text-center">
          {t('Your vote is in. You can change it until everyone has voted.')}
        </p>
      )}
    </section>
  );
}
