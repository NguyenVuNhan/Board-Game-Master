import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import type { MyTurn, PlayerAction, TableRules } from '../../shared/types';
import { useT } from '../lib/i18n';

interface ChainPickerProps {
  turn: Extract<MyTurn, { kind: 'resolve' }>;
  tableRules: TableRules;
  onAction: (a: PlayerAction) => void;
}

export function ChainPicker({ turn, tableRules, onAction }: ChainPickerProps) {
  const { t } = useT();
  const [hunterTargetId, setHunterTargetId] = useState<string | null>(null);
  const [voterIds, setVoterIds] = useState<string[]>([]);

  useEffect(() => {
    setHunterTargetId(null);
    setVoterIds([]);
  }, [turn.type]);

  const heading =
    turn.type === 'HUNTER_SHOT'
      ? t('Choose who you take with you')
      : turn.type === 'CAPTAIN_SUCCESSION'
        ? t('Pass the Captain badge')
        : t('Choose who may vote tomorrow');

  const selectedHunterTarget =
    turn.type === 'HUNTER_SHOT' && hunterTargetId
      ? turn.candidates.find((c) => c.id === hunterTargetId) ?? null
      : null;

  const toggleVoter = (id: string) => {
    setVoterIds((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]));
  };

  return (
    <section
      aria-labelledby="chain-picker-heading"
      className="bg-surface border-2 border-accent/60 rounded-3xl p-5 space-y-4"
    >
      <h2 id="chain-picker-heading" className="font-display text-xl font-extrabold text-ink">
        {heading}
      </h2>

      {turn.type === 'HUNTER_SHOT' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            {turn.candidates.map((candidate) => {
              const selected = hunterTargetId === candidate.id;
              return (
                <button
                  key={candidate.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setHunterTargetId(candidate.id)}
                  className={`min-h-12 px-3.5 py-2.5 rounded-2xl border text-sm text-left flex items-center justify-between gap-2 transition ${
                    selected
                      ? 'bg-danger/20 border-danger text-ink font-semibold'
                      : 'bg-raised border-transparent text-ink hover:bg-line'
                  }`}
                >
                  <span className="truncate">{candidate.name}</span>
                  {selected && <Check aria-hidden="true" className="w-4 h-4 shrink-0" />}
                </button>
              );
            })}
          </div>

          {selectedHunterTarget && (
            <button
              type="button"
              onClick={() =>
                onAction({
                  type: 'RESOLVE',
                  action: { type: 'RESOLVE_CHAIN', targetId: selectedHunterTarget.id },
                })
              }
              className="w-full h-12 rounded-2xl bg-accent hover:bg-accent-deep text-white font-bold text-sm transition"
            >
              {t('Shoot {name}', { name: selectedHunterTarget.name })}
            </button>
          )}

          {Boolean(tableRules.hunterMayHoldFire) && (
            <button
              type="button"
              onClick={() => onAction({ type: 'RESOLVE', action: { type: 'HUNTER_HOLD_FIRE' } })}
              className="w-full min-h-11 px-4 rounded-2xl bg-raised hover:bg-line text-sm font-medium text-muted hover:text-ink transition"
            >
              {t('Hold fire')}
            </button>
          )}
        </div>
      )}

      {turn.type === 'CAPTAIN_SUCCESSION' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            {turn.candidates.map((candidate) => (
              <button
                key={candidate.id}
                type="button"
                onClick={() =>
                  onAction({
                    type: 'RESOLVE',
                    action: { type: 'RESOLVE_CHAIN', targetId: candidate.id },
                  })
                }
                className="min-h-12 px-3.5 py-2.5 rounded-2xl bg-raised border border-transparent hover:bg-line text-sm text-left text-ink transition truncate"
              >
                {candidate.name}
              </button>
            ))}
          </div>

          {Boolean(tableRules.captainMayDestroyBadge) && (
            <button
              type="button"
              onClick={() => onAction({ type: 'RESOLVE', action: { type: 'CAPTAIN_DESTROY_BADGE' } })}
              className="w-full min-h-11 px-4 rounded-2xl bg-raised hover:bg-line text-sm font-medium text-muted hover:text-ink transition"
            >
              {t('Tear up the badge')}
            </button>
          )}
        </div>
      )}

      {turn.type === 'SCAPEGOAT_VOTERS' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            {turn.candidates.map((candidate) => {
              const selected = voterIds.includes(candidate.id);
              return (
                <button
                  key={candidate.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleVoter(candidate.id)}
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

          <button
            type="button"
            onClick={() =>
              onAction({
                type: 'RESOLVE',
                action: { type: 'SCAPEGOAT_SET_VOTERS', voterIds },
              })
            }
            className="w-full h-12 rounded-2xl bg-accent hover:bg-accent-deep text-white font-bold text-sm transition"
          >
            {t('Confirm')}
          </button>
        </div>
      )}
    </section>
  );
}
