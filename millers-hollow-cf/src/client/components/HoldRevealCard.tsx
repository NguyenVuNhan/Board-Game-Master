import { useEffect, useRef, useState } from 'react';
import { Eye, Info } from 'lucide-react';
import { CARD_BACK_IMG, ROLES } from '../../shared/roles';
import type { RoleId } from '../../shared/types';

interface HoldRevealCardProps {
  playerName: string;
  roleId: RoleId;
  onExplainRole: (roleId: RoleId) => void;
}

export function HoldRevealCard({ playerName, roleId, onExplainRole }: HoldRevealCardProps) {
  const [flipped, setFlipped] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [pressing, setPressing] = useState(false);
  const timerRef = useRef<number | null>(null);
  const role = ROLES[roleId];

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        setFlipped(false);
        setPinned(false);
        setPressing(false);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const startHold = () => {
    setPressing(true);
    timerRef.current = window.setTimeout(() => {
      setFlipped(true);
      if (navigator.vibrate) {
        try {
          navigator.vibrate(15);
        } catch {
          // Ignore vibrate errors
        }
      }
    }, 180);
  };

  const endHold = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setPressing(false);
    if (!pinned) setFlipped(false);
  };

  return (
    <div className="flex flex-col items-center space-y-3">
      <div
        className="card-scene w-full max-w-[290px] select-none touch-none"
        onPointerDown={startHold}
        onPointerUp={endHold}
        onPointerLeave={endHold}
        onPointerCancel={endHold}
      >
        <div className={`card-inner ${flipped ? 'is-flipped' : ''}`}>
          {/* Back */}
          <div className="card-face relative cursor-pointer">
            <img
              src={CARD_BACK_IMG}
              alt="Hidden Role Card"
              className="w-full h-full object-cover"
              draggable={false}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-obsidian/90 via-obsidian/20 to-transparent flex flex-col items-center justify-end p-5 text-center">
              <div className="relative w-12 h-12 mb-2 flex items-center justify-center">
                <svg className="w-12 h-12 -rotate-90" viewBox="0 0 44 44">
                  <circle cx="22" cy="22" r="19" fill="none" stroke="rgba(237,230,216,0.2)" strokeWidth="2.5" />
                  <circle
                    cx="22"
                    cy="22"
                    r="19"
                    fill="none"
                    stroke="#D99B43"
                    strokeWidth="2.5"
                    strokeDasharray="119.38"
                    strokeDashoffset={flipped ? 0 : pressing ? 30 : 119.38}
                    strokeLinecap="round"
                    className="transition-all duration-150"
                  />
                </svg>
                <Eye className="w-4 h-4 text-amberlamp absolute" />
              </div>
              <div className="font-serif text-base font-semibold text-parchment">{playerName}</div>
              <div className="text-[11px] text-ash">Press &amp; hold card to peek</div>
            </div>
          </div>

          {/* Front */}
          <div className="card-face card-face-front relative">
            <img src={role.img} alt={role.name} className="w-full h-full object-cover" draggable={false} />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-obsidian via-obsidian/90 to-transparent p-4 pt-12 text-center">
              <span
                className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider mb-1 ${
                  role.team === 'WEREWOLF'
                    ? 'bg-crimson/25 text-crimson border border-crimson/40'
                    : 'bg-sage/20 text-sage border border-sage/40'
                }`}
              >
                {role.teamLabel}
              </span>
              <h2 className="font-serif text-2xl font-bold text-parchment">{role.name}</h2>
              <p className="text-[11px] text-ash mt-1 line-clamp-2">{role.summary}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onExplainRole(roleId)}
          className="px-3.5 py-2 rounded-lg bg-slateink border border-amberlamp/40 hover:bg-amberlamp/15 text-amberlamp text-xs font-medium flex items-center gap-1.5 transition"
        >
          <Info className="w-3.5 h-3.5" />
          Explain My Role
        </button>
        <button
          type="button"
          onClick={() => {
            if (flipped) {
              setPinned(false);
              setFlipped(false);
            } else {
              setPinned(true);
              setFlipped(true);
            }
          }}
          className="px-3.5 py-2 rounded-lg bg-slateink border border-hairline hover:border-parchment/40 text-ash hover:text-parchment text-xs font-medium transition"
        >
          {flipped ? 'Hide Card' : 'Toggle Peek'}
        </button>
      </div>
    </div>
  );
}
