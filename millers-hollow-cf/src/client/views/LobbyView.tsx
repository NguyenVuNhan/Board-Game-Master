import { Check, Info, QrCode, Shuffle, X } from 'lucide-react';
import { computeDeckAndBalance, ROLES } from '../../shared/roles';
import type { DeckConfig, GmAction, ProjectedRoomState, RoleId } from '../../shared/types';

interface LobbyViewProps {
  state: ProjectedRoomState;
  onGmAction: (action: GmAction) => void;
  onOpenShare: () => void;
  onInspectRole: (roleId: RoleId) => void;
}

const SPECIAL_ROLES: Array<keyof Omit<DeckConfig, 'werewolf'>> = [
  'seer',
  'witch',
  'hunter',
  'cupid',
  'little_girl',
  'thief',
];

export function LobbyView({ state, onGmAction, onOpenShare, onInspectRole }: LobbyViewProps) {
  const isHost = state.isHostView;
  const players = isHost
    ? (state.gmState?.players ?? []).filter((p) => !p.isHost)
    : state.playerView?.roster ?? [];

  const deck = computeDeckAndBalance(players.length, state.deckConfig);
  const pct = Math.max(8, Math.min(92, Math.round(((deck.score + 12) / 26) * 100)));

  const updateDeck = (patch: Partial<DeckConfig>) => {
    onGmAction({ type: 'CONFIGURE_DECK', deckConfig: { ...state.deckConfig, ...patch } });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Roster */}
      <section className="lg:col-span-5 bg-slateink border border-hairline rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-ash">Room Roster</div>
            <h2 className="font-serif text-xl font-semibold text-parchment">
              {players.length} {players.length === 1 ? 'Player' : 'Players'} Joined
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenShare}
            className="px-3 py-2 rounded-lg bg-obsidian border border-amberlamp/40 hover:bg-amberlamp/10 text-amberlamp text-xs font-medium flex items-center gap-1.5 transition"
          >
            <QrCode className="w-3.5 h-3.5" />
            Share Room
          </button>
        </div>

        {players.length === 0 ? (
          <div className="p-6 rounded-xl bg-obsidian border border-hairline text-center text-xs text-ash">
            Waiting for friends to join room <strong className="font-mono text-amberlamp">{state.roomCode}</strong>...
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
            {players.map((p, i) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-obsidian border border-hairline"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      p.connected ? 'bg-sage' : 'bg-ash/40'
                    }`}
                  />
                  <span className="text-[11px] font-mono text-ash">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="text-sm text-parchment truncate">{p.name}</span>
                </div>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => onGmAction({ type: 'KICK_PLAYER', playerId: p.id })}
                    aria-label={`Remove ${p.name}`}
                    className="text-ash hover:text-crimson transition"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Deck Builder & Balance Meter */}
      <section className="lg:col-span-7 bg-slateink border border-hairline rounded-2xl p-5 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-ash">Deck Builder</div>
            <h2 className="font-serif text-xl font-semibold text-parchment">
              {isHost ? 'Select Village Roles' : 'Active Room Roles'}
            </h2>
          </div>
          <div className="text-right">
            <div
              className={`text-xs font-semibold ${
                deck.tone === 'crimson'
                  ? 'text-crimson'
                  : deck.tone === 'amber'
                  ? 'text-amberlamp'
                  : 'text-sage'
              }`}
            >
              {deck.label}
            </div>
            <div className="text-[11px] font-mono text-ash tabular-nums">
              Score: {deck.score > 0 ? '+' : ''}
              {deck.score}
            </div>
          </div>
        </div>

        {/* Balance Gauge */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-[11px] text-ash">
            <span className="text-crimson font-medium">Werewolves</span>
            <span className="text-sage font-medium">Village</span>
          </div>
          <div className="h-2 w-full rounded-full bg-obsidian border border-hairline overflow-hidden relative">
            <div className="absolute inset-y-0 left-1/2 w-px bg-parchment/30 z-10" />
            <div
              className="h-full bg-gradient-to-r from-crimson via-amberlamp to-sage transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Werewolf Count */}
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-obsidian border border-crimson/35">
          <div className="flex items-center gap-3">
            <img
              src={ROLES.werewolf.img}
              alt="Werewolf"
              className="w-11 h-14 rounded-md object-cover border border-hairline"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-serif font-semibold text-parchment">Werewolves</span>
                <button
                  type="button"
                  onClick={() => onInspectRole('werewolf')}
                  className="text-ash hover:text-amberlamp"
                  aria-label="Explain Werewolf"
                >
                  <Info className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs text-ash">Hunt together each night</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isHost && (
              <button
                type="button"
                onClick={() => updateDeck({ werewolf: Math.max(1, state.deckConfig.werewolf - 1) })}
                className="w-9 h-9 rounded-lg bg-slateink border border-hairline hover:border-crimson text-parchment font-mono"
              >
                −
              </button>
            )}
            <span className="w-6 text-center font-mono font-semibold text-parchment tabular-nums">
              {state.deckConfig.werewolf}
            </span>
            {isHost && (
              <button
                type="button"
                onClick={() => updateDeck({ werewolf: Math.min(6, state.deckConfig.werewolf + 1) })}
                className="w-9 h-9 rounded-lg bg-slateink border border-hairline hover:border-crimson text-parchment font-mono"
              >
                +
              </button>
            )}
          </div>
        </div>

        {/* Special Roles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {SPECIAL_ROLES.map((roleId) => {
            const r = ROLES[roleId];
            const active = state.deckConfig[roleId];
            return (
              <div
                key={roleId}
                className={`flex items-center justify-between p-2.5 rounded-xl border transition ${
                  active
                    ? 'bg-obsidian border-amberlamp/55'
                    : 'bg-obsidian/50 border-hairline opacity-70'
                }`}
              >
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => updateDeck({ [roleId]: !active })}
                  className="flex items-center gap-2.5 text-left flex-1 min-w-0 disabled:cursor-default"
                >
                  <img
                    src={r.img}
                    alt={r.name}
                    className="w-10 h-13 rounded object-cover border border-hairline shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-parchment truncate">{r.name}</div>
                    <div className="text-[11px] text-ash truncate">{r.timing}</div>
                  </div>
                </button>
                <div className="flex items-center gap-1.5 pl-2">
                  <button
                    type="button"
                    onClick={() => onInspectRole(roleId)}
                    aria-label={`Explain ${r.name}`}
                    className="w-7 h-7 rounded-md hover:bg-slateink flex items-center justify-center text-ash hover:text-amberlamp"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>
                  {isHost && (
                    <button
                      type="button"
                      onClick={() => updateDeck({ [roleId]: !active })}
                      aria-label={`Toggle ${r.name}`}
                      className={`w-6 h-6 rounded-md border flex items-center justify-center ${
                        active
                          ? 'bg-amberlamp border-amberlamp text-obsidian'
                          : 'border-hairline text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-ash">
            Auto-filled <strong className="text-parchment">{deck.villagersNeeded} Simple Villagers</strong>
            {state.deckConfig.thief && (
              <span className="text-amberlamp"> (+2 spare Thief cards)</span>
            )}
            .
          </div>
          {isHost ? (
            <button
              type="button"
              disabled={deck.overCapacity || players.length < 4}
              onClick={() => onGmAction({ type: 'START_GAME' })}
              className="px-5 py-3 rounded-xl bg-amberlamp text-obsidian font-semibold text-sm hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center justify-center gap-2 shrink-0"
            >
              <Shuffle className="w-4 h-4" />
              Deal Roles &amp; Start Night 1
            </button>
          ) : (
            <div className="text-xs text-amberlamp font-medium">
              Waiting for Game Master to deal roles...
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
