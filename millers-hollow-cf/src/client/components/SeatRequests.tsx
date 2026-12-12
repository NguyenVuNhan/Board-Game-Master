import { Smartphone } from 'lucide-react';
import type { Player, SeatRequest } from '../../shared/types';

interface SeatRequestsProps {
  requests: SeatRequest[];
  players: Player[];
  onAssign: (requestId: string, playerId: string) => void;
  onDeny: (requestId: string) => void;
}

/** GM-only: devices asking to take back a seat after the deal (lost phone, new browser). */
export function SeatRequests({ requests, players, onAssign, onDeny }: SeatRequestsProps) {
  const offline = players.filter((p) => !p.isHost && !p.connected);

  return (
    <section aria-label="Seat requests" className="mb-4 space-y-2.5">
      {requests.map((req) => {
        const wanted = req.name.trim().toLowerCase();
        // The seat whose name matches what they typed is almost always the right one: offer it first.
        const options = [...offline].sort(
          (a, b) => Number(b.name.toLowerCase() === wanted) - Number(a.name.toLowerCase() === wanted)
        );
        return (
          <div
            key={req.requestId}
            role="alert"
            className="bg-slateink border border-amberlamp/50 rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <Smartphone aria-hidden="true" className="w-4 h-4 text-amberlamp mt-0.5 shrink-0" />
              <p className="text-sm text-parchment">
                <strong>{req.name}</strong> is on a new device and wants back in.{' '}
                <span className="text-ash">Only give a seat to the person it belongs to: they will see that card.</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {options.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onAssign(req.requestId, p.id)}
                  className="h-10 px-3.5 rounded-lg bg-amberlamp text-obsidian text-xs font-semibold hover:brightness-110 transition"
                >
                  Give {p.name}'s seat
                </button>
              ))}
              <button
                type="button"
                onClick={() => onDeny(req.requestId)}
                className="h-10 px-3.5 rounded-lg bg-obsidian border border-hairline hover:border-crimson/60 text-xs font-medium text-parchment transition"
              >
                Turn down
              </button>
            </div>
            {options.length === 0 && (
              <p className="text-xs text-ash">
                Every seat is connected. Ask them to close the game on their old device first, then their seat shows
                up here.
              </p>
            )}
          </div>
        );
      })}
    </section>
  );
}
