import { Smartphone } from 'lucide-react';
import type { Player, SeatRequest } from '../../shared/types';
import { useT } from '../lib/i18n';

interface SeatRequestsProps {
  requests: SeatRequest[];
  players: Player[];
  onAssign: (requestId: string, playerId: string) => void;
  onDeny: (requestId: string) => void;
}

/** GM-only: devices asking to take back a seat after the deal (lost phone, new browser). */
export function SeatRequests({ requests, players, onAssign, onDeny }: SeatRequestsProps) {
  const { t } = useT();
  const offline = players.filter((p) => !p.isHost && !p.connected);

  return (
    <section aria-label={t('Seat requests')} className="mb-4 space-y-2.5">
      {requests.map((req) => {
        const wanted = req.name.trim().toLowerCase();
        // The offline seat whose name matches what they typed is almost always the right one.
        const match = offline.find((p) => p.name.toLowerCase() === wanted) ?? null;
        const others = offline.filter((p) => p !== match);
        return (
          <div
            key={req.requestId}
            role="alert"
            className="bg-slateink border border-amberlamp/50 rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <Smartphone aria-hidden="true" className="w-4 h-4 text-amberlamp mt-0.5 shrink-0" />
              <p className="text-sm text-parchment">
                <strong>{req.name}</strong> {t('is on a new device and wants back in.')}{' '}
                <span className="text-ash">
                  {t('Only give a seat to the person it belongs to: they will see that card.')}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {match && (
                <button
                  type="button"
                  onClick={() => onAssign(req.requestId, match.id)}
                  className="h-10 px-3.5 rounded-lg bg-amberlamp text-obsidian text-sm font-semibold hover:brightness-110 transition"
                >
                  {t('Give {name}’s seat', { name: match.name })}
                </button>
              )}
              <button
                type="button"
                onClick={() => onDeny(req.requestId)}
                className="h-10 px-3.5 rounded-lg bg-obsidian border border-hairline hover:border-crimson/60 text-sm font-medium text-parchment transition"
              >
                {t('Turn down')}
              </button>
            </div>
            {others.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-sm text-ash">{match ? t('Or another offline seat:') : t('Offline seats:')}</p>
                <div className="flex flex-wrap gap-1.5">
                  {others.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onAssign(req.requestId, p.id)}
                      className="h-10 px-3 rounded-lg bg-obsidian border border-hairline hover:border-amberlamp/50 text-sm text-parchment transition"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {offline.length === 0 && (
              <p className="text-sm text-ash">
                {t(
                  'Every seat is connected. Ask them to close the game on their old device first, then their seat shows up here.'
                )}
              </p>
            )}
          </div>
        );
      })}
    </section>
  );
}
