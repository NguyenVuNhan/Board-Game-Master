import { X } from 'lucide-react';
import { ROLES } from '../../shared/roles';
import type { RoleId } from '../../shared/types';
import { useDialog } from '../hooks/useDialog';

interface RoleInfoDrawerProps {
  open: boolean;
  tab: 'CURRENT' | 'ALL';
  selectedRoleId: RoleId;
  onSelectRole: (id: RoleId) => void;
  onChangeTab: (tab: 'CURRENT' | 'ALL') => void;
  onClose: () => void;
  /** Opened from a player's own card: skip the big art so a glance across the table can't read it. */
  discreet?: boolean;
}

export function RoleInfoDrawer({
  open,
  tab,
  selectedRoleId,
  onSelectRole,
  onChangeTab,
  onClose,
  discreet = false,
}: RoleInfoDrawerProps) {
  const panelRef = useDialog<HTMLDivElement>(open, onClose);
  if (!open) return null;
  const role = ROLES[selectedRoleId];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="grimoire-title"
        className="w-full max-w-md bg-obsidian border-l border-hairline shadow-[-12px_0_40px_rgba(0,0,0,0.6)] flex flex-col h-full"
      >
        <div className="px-5 py-4 border-b border-hairline flex items-center justify-between">
          <div>
            <h2 id="grimoire-title" className="font-serif text-lg font-semibold text-parchment">Role Grimoire</h2>
            <p className="text-xs text-ash">Base-game roles and the order they wake</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close role guide"
            className="w-10 h-10 rounded-lg bg-slateink border border-hairline hover:border-amberlamp/50 flex items-center justify-center text-ash hover:text-parchment"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div role="tablist" aria-label="Grimoire view" className="px-5 pt-1 border-b border-hairline flex gap-3">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'CURRENT'}
            onClick={() => onChangeTab('CURRENT')}
            className={`h-11 px-1 text-xs font-semibold border-b-2 transition ${
              tab === 'CURRENT'
                ? 'border-amberlamp text-amberlamp'
                : 'border-transparent text-ash hover:text-parchment'
            }`}
          >
            Selected Role
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ALL'}
            onClick={() => onChangeTab('ALL')}
            className={`h-11 px-1 text-xs font-semibold border-b-2 transition ${
              tab === 'ALL'
                ? 'border-amberlamp text-amberlamp'
                : 'border-transparent text-ash hover:text-parchment'
            }`}
          >
            All Base Roles ({Object.keys(ROLES).length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'CURRENT' ? (
            <div className="space-y-4">
              {!discreet && (
                <div className="w-48 mx-auto rounded-xl overflow-hidden border border-hairline shadow-xl">
                  <img src={role.img} alt="" className="w-full aspect-[3/4] object-cover" />
                </div>
              )}
              <div className="text-center space-y-1">
                <span
                  className={`inline-block px-2 py-0.5 rounded text-xs font-mono uppercase tracking-wider ${
                    role.team === 'WEREWOLF' ? 'bg-crimson/20 text-crimson-ink' : 'bg-sage/20 text-sage-ink'
                  }`}
                >
                  {role.teamLabel} · {role.timing}
                </span>
                <h3 className="font-serif text-2xl font-bold text-parchment">{role.name}</h3>
              </div>
              <div className="space-y-4 text-sm leading-relaxed">
                <div>
                  <h4 className="text-xs uppercase tracking-wider text-ash font-semibold mb-1">Ability</h4>
                  <p className="text-parchment">{role.summary}</p>
                </div>
                <div>
                  <h4 className="text-xs uppercase tracking-wider text-ash font-semibold mb-1">Win Condition</h4>
                  <p className="text-parchment">{role.winCondition}</p>
                </div>
                <div>
                  <h4 className="text-xs uppercase tracking-wider text-amberlamp font-semibold mb-1">Tabletop Tip</h4>
                  <p className="text-ash">{role.tip}</p>
                </div>
              </div>
            </div>
          ) : (
            Object.values(ROLES).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectRole(item.id);
                  onChangeTab('CURRENT');
                }}
                className="w-full text-left bg-slateink border border-hairline hover:border-amberlamp/50 rounded-xl p-3 flex items-start gap-3 transition"
              >
                <img
                  src={item.img}
                  alt=""
                  className="w-12 h-16 rounded-md object-cover border border-hairline shrink-0"
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-serif font-semibold text-sm text-parchment">
                      {item.name}
                    </span>
                    <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-obsidian text-ash">
                      {item.timing}
                    </span>
                  </div>
                  <p className="text-xs text-ash line-clamp-2">{item.summary}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
