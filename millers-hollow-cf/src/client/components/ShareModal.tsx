import { X } from 'lucide-react';
import { buildQrMatrix } from '../lib/qr';

interface ShareModalProps {
  open: boolean;
  roomCode: string;
  onCopy: () => void;
  onClose: () => void;
}

export function ShareModal({ open, roomCode, onCopy, onClose }: ShareModalProps) {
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
      <div className="w-full max-w-sm bg-slateink border border-hairline rounded-2xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-serif text-lg font-semibold text-parchment">Invite Friends</h3>
            <p className="text-xs text-ash mt-0.5">Share the link or room code to join on mobile</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="w-8 h-8 rounded-lg bg-obsidian border border-hairline flex items-center justify-center text-ash hover:text-parchment"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-parchment p-4 rounded-xl flex items-center justify-center">
          <svg viewBox="0 0 21 21" className="w-44 h-44" shapeRendering="crispEdges">
            {grid.map((row, r) =>
              row.map((filled, c) =>
                filled ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#0E1012" /> : null
              )
            )}
          </svg>
        </div>

        <div className="bg-obsidian border border-hairline rounded-xl p-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-wider text-ash">Room Code</div>
            <div className="font-mono text-lg font-semibold text-amberlamp tracking-widest">
              {roomCode}
            </div>
          </div>
          <button
            type="button"
            onClick={onCopy}
            className="px-3.5 py-2 rounded-lg bg-amberlamp text-obsidian font-semibold text-xs hover:brightness-110 transition"
          >
            Copy Link
          </button>
        </div>
      </div>
    </div>
  );
}
