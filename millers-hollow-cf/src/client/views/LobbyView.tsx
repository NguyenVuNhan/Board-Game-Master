import { useState } from 'react';
import { Check, ChevronDown, Info, Minus, Plus, QrCode, Shuffle, X } from 'lucide-react';
import { computeDeckAndBalance, DECK_TOGGLE_ROLE, recommendedWolves, ROLES, type DeckToggle } from '../../shared/roles';
import {
  TABLE_RULE_DEFAULTS,
  TABLE_RULE_DEFS,
  tableRule,
  VN_TABLE_PRESET,
  type TableRuleGroup,
} from '../../shared/tableRules';
import type { DeckConfig, GmAction, ProjectedRoomState, RoleId, TableRules } from '../../shared/types';
import { useT } from '../lib/i18n';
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

const TABLE_RULE_GROUPS: { id: TableRuleGroup; label: string }[] = [
  { id: 'deaths', label: 'Deaths and cards' },
  { id: 'votes', label: 'Votes and Captain' },
  { id: 'wolves', label: 'Werewolves' },
  { id: 'seer', label: 'Seer' },
  { id: 'witch', label: 'Witch' },
  { id: 'hunter', label: 'Hunter' },
  { id: 'others', label: 'Other roles' },
];

export function LobbyView({ state, onGmAction, onOpenShare, onInspectRole }: LobbyViewProps) {
  const { t, role } = useT();
  const isHost = state.isHostView;

  const toggleLabel = (id: DeckToggle): string => {
    if (id === 'two_sisters') return t('Two Sisters');
    if (id === 'three_brothers') return t('Three Brothers');
    return role(DECK_TOGGLE_ROLE[id]);
  };

  const presetText = (id: string): { label: string; description: string } => {
    switch (id) {
      case 'first':
        return {
          label: t('First game'),
          description: t('Seer and Witch only. The easiest table to run and to learn.'),
        };
      case 'classic':
        return {
          label: t('Classic'),
          description: t('The base box: Seer, Witch, Hunter, Cupid and the Little Girl.'),
        };
      case 'allies':
        return {
          label: t('Village allies'),
          description: t('A stronger village: Defender, Elder, the Sisters and the Scapegoat join the classics.'),
        };
      case 'wild':
        return {
          label: t('Wild night'),
          description: t('Loyalties shift: Wild Child, Wolf-Hound, Raven, Big Bad Wolf and the Piper.'),
        };
      default: {
        const p = PRESETS.find((x) => x.id === id);
        return { label: p?.label ?? id, description: p?.description ?? '' };
      }
    }
  };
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
      ? t('Need at least {min} players to deal ({count} joined).', { min: MIN_PLAYERS, count: players.length })
      : deck.overCapacity
        ? excess === 1
          ? t('{cards} role cards for {seats} seats. Remove 1 role or wait for more players.', {
              cards: specialCount,
              seats: deck.targetTotal,
            })
          : t('{cards} role cards for {seats} seats. Remove {excess} roles or wait for more players.', {
              cards: specialCount,
              seats: deck.targetTotal,
              excess,
            })
        : null;

  // Before the table fills, the deck isn't wrong yet; it is waiting for players.
  const balanceLabel =
    deck.label === 'Wolf-Favored'
      ? t('Wolf-Favored')
      : deck.label === 'Village-Favored'
        ? t('Village-Favored')
        : t('Balanced');
  const meterLabel = tooFew ? t('Waiting for players') : deck.overCapacity ? t('Too many roles') : balanceLabel;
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
    if (!preset) return t('Pick a starting deck sized to your table, then adjust it below.');
    const { description } = presetText(preset.id);
    const left = preset.roles.filter((r) => !state.deckConfig[r]);
    if (left.length === 0) return description;
    const names = left.map((r) => toggleLabel(r)).join(', ');
    return t('{description} Left out at {count} players: {names}.', {
      description,
      count: players.length,
      names,
    });
  })();

  const updateDeck = (patch: Partial<DeckConfig>) => {
    onGmAction({ type: 'CONFIGURE_DECK', deckConfig: { ...state.deckConfig, ...patch } });
  };

  const deckRoles = new Set<RoleId>(deck.cards);
  const visibleRules = TABLE_RULE_DEFS.filter((def) => !def.roles || def.roles.some((r) => deckRoles.has(r)));
  const changedRules = visibleRules.filter((def) => tableRule(state, def.key) !== TABLE_RULE_DEFAULTS[def.key]).length;
  const [showRules, setShowRules] = useState(false);

  const matchesRulesPreset = (preset: TableRules) =>
    TABLE_RULE_DEFS.every((def) => tableRule(state, def.key) === tableRule({ tableRules: preset }, def.key));
  const isOfficialRules = matchesRulesPreset({});
  const isVietnameseRules = matchesRulesPreset(VN_TABLE_PRESET);

  const setRule = (key: keyof TableRules, value: string | number | boolean) => {
    const next: TableRules = { ...state.tableRules };
    (next as Record<keyof TableRules, unknown>)[key] = value;
    onGmAction({ type: 'SET_TABLE_RULES', tableRules: next });
  };

  return (
    <div className="space-y-5">
      {removed && (
        <div role="alert" className="bg-slateink border border-crimson/50 rounded-2xl p-4 text-sm text-parchment">
          {t('The Game Master removed you from this room. Ask them for a fresh invite to rejoin.')}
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
              {players.length === 1
                ? t('{count} Player Joined', { count: players.length })
                : t('{count} Players Joined', { count: players.length })}
            </h2>
            <button
              type="button"
              onClick={onOpenShare}
              className="h-10 px-3 rounded-lg bg-obsidian border border-amberlamp/40 hover:bg-amberlamp/10 text-amberlamp text-xs font-medium flex items-center gap-1.5 transition shrink-0"
            >
              <QrCode className="w-4 h-4" />
              {t('Invite')}
            </button>
          </div>

          {players.length === 0 ? (
            <p className="py-6 text-center text-sm text-ash">
              {t('Waiting for friends to join room')}{' '}
              <strong className="font-mono text-amberlamp">{state.roomCode}</strong>…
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
                        {t('You')}
                      </span>
                    )}
                    {!p.connected && <span className="text-xs text-ash shrink-0">{t('offline')}</span>}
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
                        {t('Remove')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmKick(p.id)}
                        aria-label={t('Remove {name}', { name: p.name })}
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
              {isHost ? t('Choose the Roles') : t('Roles in This Game')}
            </h2>
            <div className={`text-sm font-semibold shrink-0 ${meterTone}`}>{meterLabel}</div>
          </div>

          {/* Balance Gauge */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-medium">
              <span className="text-crimson-ink">{t('Favors Werewolves')}</span>
              <span className="text-sage-ink">{t('Favors Village')}</span>
            </div>
            <div
              role="meter"
              aria-label={t('Deck balance')}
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
              <h3 className="text-sm font-semibold text-ash">{t('Quick start')}</h3>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => {
                  const pt = presetText(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={activePreset === p.id}
                      title={pt.description}
                      onClick={() =>
                        onGmAction({ type: 'CONFIGURE_DECK', deckConfig: deckForPreset(p, players.length) })
                      }
                      className={`h-10 px-3 rounded-lg border text-sm font-medium transition ${
                        activePreset === p.id
                          ? 'bg-amberlamp text-obsidian border-amberlamp'
                          : 'bg-obsidian border-hairline text-parchment hover:border-amberlamp/50'
                      }`}
                    >
                      {pt.label}
                    </button>
                  );
                })}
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
                  <span className="font-serif font-semibold text-parchment">{t('Werewolves')}</span>
                  <button
                    type="button"
                    onClick={() => onInspectRole('werewolf')}
                    className="w-9 h-9 rounded-md flex items-center justify-center text-ash hover:text-amberlamp hover:bg-slateink"
                    aria-label={t('Explain {role}', { role: role('werewolf') })}
                  >
                    <Info className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-ash">{t('Hunt together each night')}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isHost && (
                <button
                  type="button"
                  disabled={state.deckConfig.werewolf <= MIN_WOLVES}
                  onClick={() => updateDeck({ werewolf: Math.max(MIN_WOLVES, state.deckConfig.werewolf - 1) })}
                  aria-label={t('One fewer Werewolf')}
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
                  aria-label={t('One more Werewolf')}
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
                {startsLevel && (
                  <>
                    {t('{wolves} Werewolves against {villagers} villagers: the pack starts level with the village.', {
                      wolves,
                      villagers: players.length - wolves,
                    })}{' '}
                  </>
                )}
                {suggestedWolves === 1
                  ? t('Suggested for {count} players: 1 Werewolf.', { count: players.length })
                  : t('Suggested for {count} players: {wolves} Werewolves.', {
                      count: players.length,
                      wolves: suggestedWolves,
                    })}
              </p>
              {isHost && wolves !== suggestedWolves && (
                <button
                  type="button"
                  onClick={() => updateDeck({ werewolf: suggestedWolves })}
                  className="h-10 px-3 rounded-lg bg-obsidian border border-hairline hover:border-amberlamp/50 text-sm text-parchment shrink-0"
                >
                  {t('Use {count}', { count: suggestedWolves })}
                </button>
              )}
            </div>
          )}

          {/* Special Roles */}
          <ul className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-4 divide-y divide-hairline sm:divide-y-0">
            {(showMore ? SPECIAL_ROLES : SPECIAL_ROLES.slice(0, BASE_ROLES)).map((roleId) => {
              const r = ROLES[DECK_TOGGLE_ROLE[roleId]];
              const label = toggleLabel(roleId);
              const timing = role(r.id, 'timing');
              const active = Boolean(state.deckConfig[roleId]);
              return (
                <li key={roleId} className="flex items-center gap-1 py-1.5">
                  <button
                    type="button"
                    disabled={!isHost}
                    aria-pressed={active}
                    aria-label={`${label}, ${timing}`}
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
                      <span className="block text-xs text-ash truncate">{timing}</span>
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
                        {active ? t('In play') : t('Off')}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onInspectRole(r.id)}
                    aria-label={t('Explain {role}', { role: label })}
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
              ? t('Show fewer roles')
              : expansionInPlay > 0
                ? t('More roles ({count}) · {inPlay} in play', { count: expansion.length, inPlay: expansionInPlay })
                : t('More roles ({count})', { count: expansion.length })}
          </button>

          {/* Table rules */}
          <div className="pt-4 border-t border-hairline space-y-4">
            <button
              type="button"
              aria-expanded={showRules}
              onClick={() => setShowRules((v) => !v)}
              className="w-full h-11 px-3 rounded-lg border border-hairline text-sm text-parchment hover:border-amberlamp/50 flex items-center justify-between gap-2 transition"
            >
              <span>
                {changedRules > 0
                  ? t('Table rules · {count} changed', { count: changedRules })
                  : t('Table rules')}
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`w-4 h-4 text-ash shrink-0 transition-transform ${showRules ? 'rotate-180' : ''}`}
              />
            </button>

            {showRules && (
              <div className="space-y-4">
                {isHost ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      aria-pressed={isOfficialRules}
                      onClick={() => onGmAction({ type: 'SET_TABLE_RULES', tableRules: {} })}
                      className={`h-10 px-3 rounded-lg border text-sm font-medium transition ${
                        isOfficialRules
                          ? 'bg-amberlamp text-obsidian border-amberlamp'
                          : 'bg-obsidian border-hairline text-parchment hover:border-amberlamp/50'
                      }`}
                    >
                      {t('Official rules')}
                    </button>
                    <button
                      type="button"
                      aria-pressed={isVietnameseRules}
                      onClick={() => onGmAction({ type: 'SET_TABLE_RULES', tableRules: { ...VN_TABLE_PRESET } })}
                      className={`h-10 px-3 rounded-lg border text-sm font-medium transition ${
                        isVietnameseRules
                          ? 'bg-amberlamp text-obsidian border-amberlamp'
                          : 'bg-obsidian border-hairline text-parchment hover:border-amberlamp/50'
                      }`}
                    >
                      {t('Vietnamese table')}
                    </button>
                  </div>
                ) : isOfficialRules || isVietnameseRules ? (
                  <p className="text-xs font-medium text-amberlamp px-2">
                    {isOfficialRules ? t('Official rules') : t('Vietnamese table')}
                  </p>
                ) : null}

                {TABLE_RULE_GROUPS.map((group) => {
                  const rules = visibleRules.filter((def) => def.group === group.id);
                  if (rules.length === 0) return null;
                  return (
                    <div key={group.id} className="space-y-1">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-ash px-2 pt-1">
                        {t(group.label)}
                      </h3>
                      {rules.map((def) => {
                        const current = tableRule(state, def.key);
                        const isChanged = current !== TABLE_RULE_DEFAULTS[def.key];

                        if (def.options) {
                          const selectedOption = def.options.find((opt) => opt.value === current);
                          if (!isHost) {
                            return (
                              <div key={def.key} className="flex items-center justify-between gap-3 p-2 rounded-lg">
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-medium text-parchment">{t(def.label)}</span>
                                  {def.help && <span className="block text-xs text-ash">{t(def.help)}</span>}
                                </span>
                                <span
                                  className={`text-xs shrink-0 text-right ${isChanged ? 'text-amberlamp font-medium' : 'text-ash'}`}
                                >
                                  {selectedOption ? t(selectedOption.label) : String(current)}
                                </span>
                              </div>
                            );
                          }
                          return (
                            <div key={def.key} className="p-2 rounded-lg space-y-2">
                              <div>
                                <span className="block text-sm font-medium text-parchment">{t(def.label)}</span>
                                {def.help && <span className="block text-xs text-ash">{t(def.help)}</span>}
                              </div>
                              <div role="group" aria-label={t(def.label)} className="flex flex-wrap gap-1.5">
                                {def.options.map((opt) => {
                                  const selected = current === opt.value;
                                  return (
                                    <button
                                      key={String(opt.value)}
                                      type="button"
                                      aria-pressed={selected}
                                      onClick={() => setRule(def.key, opt.value)}
                                      className={`min-h-9 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition ${
                                        selected
                                          ? 'bg-amberlamp text-obsidian border-amberlamp'
                                          : 'bg-obsidian border-hairline text-parchment hover:border-amberlamp/50'
                                      }`}
                                    >
                                      {t(opt.label)}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        }

                        const checked = Boolean(current);
                        return (
                          <button
                            key={def.key}
                            type="button"
                            disabled={!isHost}
                            aria-pressed={checked}
                            onClick={() => setRule(def.key, !checked)}
                            className="w-full flex items-center justify-between gap-3 text-left p-2 rounded-lg disabled:cursor-default enabled:hover:bg-obsidian transition"
                          >
                            <span className="min-w-0 flex-1">
                              <span className={`block text-sm font-medium ${checked ? 'text-parchment' : 'text-ash'}`}>
                                {t(def.label)}
                              </span>
                              {def.help && <span className="block text-xs text-ash">{t(def.help)}</span>}
                            </span>
                            {isHost ? (
                              <span
                                aria-hidden="true"
                                className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${
                                  checked
                                    ? 'bg-amberlamp border-amberlamp text-obsidian'
                                    : 'border-ash/60 text-transparent'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </span>
                            ) : (
                              <span className={`text-xs shrink-0 ${checked ? 'text-amberlamp' : 'text-ash'}`}>
                                {checked ? t('On') : t('Off')}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="pt-4 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-ash space-y-1">
              <p>
                {t('Plus')}{' '}
                <strong className="text-parchment">
                  {deck.villagersNeeded === 1
                    ? t('{count} Simple Villager', { count: deck.villagersNeeded })
                    : t('{count} Simple Villagers', { count: deck.villagersNeeded })}
                </strong>
                {state.deckConfig.thief && (
                  <span className="text-amberlamp"> {t('and 2 spare cards for the Thief')}</span>
                )}
                .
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
                {t('Deal the cards')}
              </button>
            ) : (
              <p className="text-xs text-amberlamp font-medium">{t('Waiting for the Game Master to deal roles…')}</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
