import { useState } from 'react';
import { Check, Info, Minus, Plus, QrCode, Shuffle, X } from 'lucide-react';
import {
  computeDeckAndBalance,
  DECK_TOGGLE_LABEL,
  DECK_TOGGLE_ROLE,
  recommendedWolves,
  ROLES,
  type DeckToggle,
} from '../../shared/roles';
import type { DeckConfig, GmAction, ProjectedRoomState, RoleId } from '../../shared/types';
import { deckForPreset, matchingPreset, PRESETS } from '../lib/presets';

interface LobbyViewProps {
  state: ProjectedRoomState;
  onGmAction: (action: GmAction) => void;
  onOpenShare: () => void;
  onInspectRole: (roleId: RoleId) => void;
}

/** The base box; everything after it folds under "More roles". */
const BASE_ROLES = 7;

const SPECIAL_ROLES: DeckToggle[] = [
  'seer',
  'witch',
  'hunter',
  'cupid',
  'little_girl',
  'thief',
  'defender',
  'elder',
  'scapegoat',
  'village_idiot',
  'two_sisters',
  'three_brothers',
  'wild_child',
  'wolf_hound',
  'accursed_wolf_father',
  'big_bad_wolf',
  'white_werewolf',
  'raven',
  'stuttering_judge',
  'angel',
  'piper',
];

const MIN_PLAYERS = 4;
const MIN_WOLVES = 1;
const MAX_WOLVES = 6;

export function LobbyView({ state, onGmAction, onOpenShare, onInspectRole }: LobbyViewProps) {
  const isHost = state.isHostView;
  const players = isHost ? (state.gmState?.players ?? []).filter((p) => !p.isHost) : (state.playerView?.roster ?? []);
  const removed = !isHost && state.playerView && !state.playerView.me;
  const myId = state.playerView?.me?.id ?? null;
  // Removing a player is one tap away from their name: ask once before doing it.
  const [confirmKick, setConfirmKick] = useState<string | null>(null);
  const tooFew = players.length < MIN_PLAYERS;

  const deck = computeDeckAndBalance(players.length, state.deckConfig);
  const pct = Math.max(8, Math.min(92, Math.round(((deck.score + 12) / 26) * 100)));
  const specialCount = deck.cards.length - deck.villagersNeeded;
  const excess = specialCount - deck.targetTotal;

  // Why the deal is blocked, in the GM's terms, so a disabled button never stands unexplained.
  const blocker =
    players.length < MIN_PLAYERS
      ? `Need at least ${MIN_PLAYERS} players to deal (${players.length} joined).`
      : deck.overCapacity
        ? `${specialCount} role cards for ${deck.targetTotal} seats. Remove ${excess} role${
            excess === 1 ? '' : 's'
          } or wait for more players.`
        : null;

  // Before the table fills, the deck isn't wrong yet; it is waiting for players.
  const meterLabel = tooFew ? 'Waiting for players' : deck.overCapacity ? 'Too many roles' : deck.label;
  const meterTone = tooFew
    ? 'text-ash'
    : deck.overCapacity || deck.tone === 'crimson'
      ? 'text-crimson-ink'
      : deck.tone === 'amber'
        ? 'text-amberlamp'
        : 'text-sage-ink';

  const suggestedWolves = recommendedWolves(players.length);
  const wolves = state.deckConfig.werewolf;
  // Wolves level with the village at the deal means the game is decided before it starts.
  const startsLevel = !tooFew && wolves * 2 >= players.length;

  const expansion = SPECIAL_ROLES.slice(BASE_ROLES);
  const expansionInPlay = expansion.filter((r) => state.deckConfig[r]).length;
  const [showMore, setShowMore] = useState(expansionInPlay > 0);
  const activePreset = matchingPreset(state.deckConfig, players.length);
  const presetNote = (() => {
    const preset = PRESETS.find((p) => p.id === activePreset);
    if (!preset) return 'Pick a starting deck sized to your table, then adjust it below.';
    const left = preset.roles.filter((r) => !state.deckConfig[r]);
    if (left.length === 0) return preset.description;
    const names = left.map((r) => DECK_TOGGLE_LABEL[r] ?? ROLES[DECK_TOGGLE_ROLE[r]].name).join(', ');
    return `${preset.description} Left out at ${players.length} players: ${names}.`;
  })();

  const updateDeck = (patch: Partial<DeckConfig>) => {
    onGmAction({ type: 'CONFIGURE_DECK', deckConfig: { ...state.deckConfig, ...patch } });
  };

  return (
    <div className="space-y-5">
      {removed && (
        <div role="alert" className="bg-slateink border border-crimson/50 rounded-2xl p-4 text-sm text-parchment">
          The Game Master removed you from this room. Ask them for a fresh invite to rejoin.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Roster */}
        <section
          aria-labelledby="roster-heading"
          className="lg:col-span-5 bg-slateink border border-hairline rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="roster-heading" className="font-serif text-xl font-semibold text-parchment">
              {players.length} {players.length === 1 ? 'Player' : 'Players'} Joined
            </h2>
            <button
              type="button"
              onClick={onOpenShare}
              className="h-10 px-3 rounded-lg bg-obsidian border border-amberlamp/40 hover:bg-amberlamp/10 text-amberlamp text-xs font-medium flex items-center gap-1.5 transition shrink-0"
            >
              <QrCode className="w-4 h-4" />
              Invite
            </button>
          </div>

          {players.length === 0 ? (
            <p className="py-6 text-center text-sm text-ash">
              Waiting for friends to join room <strong className="font-mono text-amberlamp">{state.roomCode}</strong>…
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-1.5 max-h-80 overflow-y-auto">
              {players.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-1 pl-3 pr-1 h-12 rounded-lg bg-obsidian"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`w-2 h-2 rounded-full shrink-0 ${p.connected ? 'bg-sage' : 'bg-hairline'}`}
                    />
                    <span className={`text-sm truncate ${p.connected ? 'text-parchment' : 'text-ash'}`}>{p.name}</span>
                    {p.id === myId && (
                      <span className="px-1.5 py-0.5 rounded bg-amberlamp/15 text-amberlamp text-xs font-medium shrink-0">
                        You
                      </span>
                    )}
                    {!p.connected && <span className="text-xs text-ash shrink-0">offline</span>}
                  </div>
                  {isHost &&
                    (confirmKick === p.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          onGmAction({ type: 'KICK_PLAYER', playerId: p.id });
                          setConfirmKick(null);
                        }}
                        onBlur={() => setConfirmKick(null)}
                        autoFocus
                        className="h-10 px-2.5 rounded-md bg-crimson-deep text-parchment text-sm font-medium shrink-0"
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmKick(p.id)}
                        aria-label={`Remove ${p.name}`}
                        className="w-10 h-10 rounded-md flex items-center justify-center text-ash hover:text-crimson-ink hover:bg-slateink transition shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    ))}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Deck Builder & Balance Meter */}
        <section
          aria-labelledby="deck-heading"
          className="lg:col-span-7 bg-slateink border border-hairline rounded-2xl p-5 space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <h2 id="deck-heading" className="font-serif text-xl font-semibold text-parchment">
              {isHost ? 'Choose the Roles' : 'Roles in This Game'}
            </h2>
            <div className={`text-sm font-semibold shrink-0 ${meterTone}`}>{meterLabel}</div>
          </div>

          {/* Balance Gauge */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-medium">
              <span className="text-crimson-ink">Favors Werewolves</span>
              <span className="text-sage-ink">Favors Village</span>
            </div>
            <div
              role="meter"
              aria-label="Deck balance"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              aria-valuetext={meterLabel}
              className="h-2 w-full rounded-full bg-obsidian border border-hairline overflow-hidden relative"
            >
              <div className="absolute inset-y-0 left-1/2 w-px bg-parchment/30 z-10" />
              <div
                className="h-full bg-gradient-to-r from-crimson via-amberlamp to-sage transition-[width] duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {isHost && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-ash">Quick start</h3>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={activePreset === p.id}
                    title={p.description}
                    onClick={() => onGmAction({ type: 'CONFIGURE_DECK', deckConfig: deckForPreset(p, players.length) })}
                    className={`h-10 px-3 rounded-lg border text-sm font-medium transition ${
                      activePreset === p.id
                        ? 'bg-amberlamp text-obsidian border-amberlamp'
                        : 'bg-obsidian border-hairline text-parchment hover:border-amberlamp/50'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <p className="text-sm text-ash">{presetNote}</p>
            </div>
          )}

          {/* Werewolf Count */}
          <div className="flex items-center justify-between gap-3 py-3 border-y border-hairline">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={ROLES.werewolf.img}
                alt=""
                className="w-11 h-14 rounded-md object-cover border border-hairline shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="font-serif font-semibold text-parchment">Werewolves</span>
                  <button
                    type="button"
                    onClick={() => onInspectRole('werewolf')}
                    className="w-9 h-9 rounded-md flex items-center justify-center text-ash hover:text-amberlamp hover:bg-slateink"
                    aria-label="Explain Werewolf"
                  >
                    <Info className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-ash">Hunt together each night</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isHost && (
                <button
                  type="button"
                  disabled={state.deckConfig.werewolf <= MIN_WOLVES}
                  onClick={() => updateDeck({ werewolf: Math.max(MIN_WOLVES, state.deckConfig.werewolf - 1) })}
                  aria-label="One fewer Werewolf"
                  className="w-10 h-10 rounded-lg bg-slateink border border-hairline hover:border-crimson text-parchment flex items-center justify-center disabled:text-ash disabled:hover:border-hairline disabled:cursor-not-allowed"
                >
                  <Minus className="w-4 h-4" />
                </button>
              )}
              <span aria-live="polite" className="w-7 text-center font-mono font-semibold text-parchment tabular-nums">
                {state.deckConfig.werewolf}
              </span>
              {isHost && (
                <button
                  type="button"
                  disabled={state.deckConfig.werewolf >= MAX_WOLVES}
                  onClick={() => updateDeck({ werewolf: Math.min(MAX_WOLVES, state.deckConfig.werewolf + 1) })}
                  aria-label="One more Werewolf"
                  className="w-10 h-10 rounded-lg bg-slateink border border-hairline hover:border-crimson text-parchment flex items-center justify-center disabled:text-ash disabled:hover:border-hairline disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {!tooFew && (wolves !== suggestedWolves || startsLevel) && (
            <div className="-mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className={startsLevel ? 'text-crimson-ink' : 'text-ash'}>
                {startsLevel
                  ? `${wolves} Werewolves against ${players.length - wolves} villagers: the pack starts level with the village. `
                  : ''}
                Suggested for {players.length} players: {suggestedWolves}{' '}
                {suggestedWolves === 1 ? 'Werewolf' : 'Werewolves'}.
              </p>
              {isHost && wolves !== suggestedWolves && (
                <button
                  type="button"
                  onClick={() => updateDeck({ werewolf: suggestedWolves })}
                  className="h-10 px-3 rounded-lg bg-obsidian border border-hairline hover:border-amberlamp/50 text-sm text-parchment shrink-0"
                >
                  Use {suggestedWolves}
                </button>
              )}
            </div>
          )}

          {/* Special Roles */}
          <ul className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-4 divide-y divide-hairline sm:divide-y-0">
            {(showMore ? SPECIAL_ROLES : SPECIAL_ROLES.slice(0, BASE_ROLES)).map((roleId) => {
              const r = ROLES[DECK_TOGGLE_ROLE[roleId]];
              const label = DECK_TOGGLE_LABEL[roleId] ?? r.name;
              const active = Boolean(state.deckConfig[roleId]);
              return (
                <li key={roleId} className="flex items-center gap-1 py-1.5">
                  <button
                    type="button"
                    disabled={!isHost}
                    aria-pressed={active}
                    aria-label={`${label}, ${r.timing}`}
                    onClick={() => updateDeck({ [roleId]: !active })}
                    className="flex items-center gap-2.5 text-left flex-1 min-w-0 p-1 rounded-lg disabled:cursor-default enabled:hover:bg-obsidian transition"
                  >
                    <img
                      src={r.img}
                      alt=""
                      className={`w-10 h-13 rounded object-cover border border-hairline shrink-0 transition ${
                        active ? '' : 'grayscale brightness-75'
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm font-medium truncate ${active ? 'text-parchment' : 'text-ash'}`}>
                        {label}
                      </span>
                      <span className="block text-xs text-ash truncate">{r.timing}</span>
                    </span>
                    {isHost ? (
                      <span
                        aria-hidden="true"
                        className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${
                          active ? 'bg-amberlamp border-amberlamp text-obsidian' : 'border-ash/60 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    ) : (
                      <span className={`text-xs shrink-0 ${active ? 'text-amberlamp' : 'text-ash'}`}>
                        {active ? 'In play' : 'Off'}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onInspectRole(r.id)}
                    aria-label={`Explain ${label}`}
                    className="w-10 h-10 rounded-lg hover:bg-slateink flex items-center justify-center text-ash hover:text-amberlamp shrink-0"
                  >
                    <Info className="w-4 h-4" />
                  </button>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            aria-expanded={showMore}
            onClick={() => setShowMore((v) => !v)}
            className="w-full h-11 rounded-lg border border-hairline text-sm text-parchment hover:border-amberlamp/50"
          >
            {showMore
              ? 'Show fewer roles'
              : `More roles (${expansion.length})${expansionInPlay > 0 ? ` · ${expansionInPlay} in play` : ''}`}
          </button>

          {/* Footer */}
          <div className="pt-4 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-ash space-y-1">
              <p>
                Plus{' '}
                <strong className="text-parchment">
                  {deck.villagersNeeded} Simple {deck.villagersNeeded === 1 ? 'Villager' : 'Villagers'}
                </strong>
                {state.deckConfig.thief && <span className="text-amberlamp"> and 2 spare cards for the Thief</span>}.
              </p>
              {isHost && blocker && (
                <p id="deal-blocker" className="text-crimson-ink font-medium">
                  {blocker}
                </p>
              )}
            </div>
            {isHost ? (
              <button
                type="button"
                disabled={!!blocker}
                aria-describedby={blocker ? 'deal-blocker' : undefined}
                onClick={() => onGmAction({ type: 'START_GAME' })}
                className="h-12 px-5 rounded-xl bg-amberlamp text-obsidian font-semibold text-sm hover:brightness-110 disabled:bg-slatehover disabled:text-ash disabled:cursor-not-allowed disabled:hover:brightness-100 transition flex items-center justify-center gap-2 shrink-0"
              >
                <Shuffle className="w-4 h-4" />
                Deal the cards
              </button>
            ) : (
              <p className="text-xs text-amberlamp font-medium">Waiting for the Game Master to deal roles…</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
