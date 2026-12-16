import { X } from 'lucide-react';
import { buildQrMatrix } from '../lib/qr';
import { useT } from '../lib/i18n';
import { useDialog } from '../hooks/useDialog';

interface ShareModalProps {
  open: boolean;
  roomCode: string;
  onCopy: () => void;
  onClose: () => void;
}

export function ShareModal({ open, roomCode, onCopy, onClose }: ShareModalProps) {
  const { t } = useT();
  const panelRef = useDialog<HTMLDivElement>(open, onClose);
  if (!open) return null;
  const inviteUrl = `${window.location.origin}/room/${roomCode}`;
  const grid = buildQrMatrix(inviteUrl);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        className="w-full max-w-sm bg-surface border border-transparent rounded-3xl p-6 space-y-5 shadow-[0_24px_60px_rgba(0,0,0,0.6)]"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 id="share-title" className="font-display text-lg font-bold text-ink">
              {t('Invite Friends')}
            </h2>
            <p className="text-xs text-muted mt-0.5">{t('Scan with a phone camera, or share the code.')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close invite')}
            className="w-10 h-10 rounded-xl bg-raised border border-transparent flex items-center justify-center text-muted hover:text-ink"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-ink p-4 rounded-2xl flex items-center justify-center">
          <svg
            viewBox={`0 0 ${grid.length} ${grid.length}`}
            className="w-48 h-48"
            shapeRendering="crispEdges"
            role="img"
            aria-label={t('QR code linking to {url}', { url: inviteUrl })}
          >
            {grid.map((row, r) =>
              row.map((filled, c) =>
                filled ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#121216" /> : null
              )
            )}
          </svg>
        </div>

        <div className="pt-4 border-t border-line flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs uppercase tracking-wider text-muted">{t('Room Code')}</div>
            <div className="tabular-nums text-lg font-semibold text-accent-ink tracking-widest">{roomCode}</div>
          </div>
          <button
            type="button"
            onClick={onCopy}
            className="h-11 px-4 rounded-xl bg-accent text-white font-semibold text-xs hover:brightness-110 transition"
          >
            {t('Copy Link')}
          </button>
        </div>
      </div>
    </div>
  );
}
