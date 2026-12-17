import { useEffect, useState } from 'react';
import { Check, ChevronDown, Info, Minus, Plus, QrCode, Shuffle, UserPlus, X } from 'lucide-react';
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
import { deckForPreset, matchingPreset, PRESETS, sameDeck } from '../lib/presets';

interface LobbyViewProps {
  state: ProjectedRoomState;
  onGmAction: (action: GmAction) => void;
  onOpenShare: () => void;
  onInspectRole: (roleId: RoleId) => void;
  /** A removed player leaves the room for the home page. */
  onLeave: () => void;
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

export function LobbyView({ state, onGmAction, onOpenShare, onInspectRole, onLeave }: LobbyViewProps) {
  const { t, role } = useT();
  const isHost = state.isHostView;
  const [showHostPlayInfo, setShowHostPlayInfo] = useState(false);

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
    ? 'text-muted'
    : deck.overCapacity || deck.tone === 'crimson'
      ? 'text-danger-ink'
      : deck.tone === 'amber'
        ? 'text-accent-ink'
        : 'text-good-ink';

  const suggestedWolves = recommendedWolves(players.length);
  const wolves = state.deckConfig.werewolf;
  // Wolves level with the village at the deal means the game is decided before it starts.
  const startsLevel = !tooFew && wolves * 2 >= players.length;

  const expansion = SPECIAL_ROLES.slice(BASE_ROLES);
  const expansionInPlay = expansion.filter((r) => state.deckConfig[r]).length;
  const [showMore, setShowMore] = useState(expansionInPlay > 0);
  // The preset the GM tapped. Before the table fills, several presets trim to the same deck,
  // so this keeps their choice highlighted and regrows its deck as players join. Any hand edit
  // to the deck (updateDeck below) lets go of it.
  const [chosenPreset, setChosenPreset] = useState<string | null>(null);
  const following = isHost ? PRESETS.find((p) => p.id === chosenPreset) : undefined;
  const activePreset = following ? following.id : matchingPreset(state.deckConfig, players.length);
  useEffect(() => {
    if (!following) return;
    const want = deckForPreset(following, players.length);
    if (!sameDeck(want, state.deckConfig)) onGmAction({ type: 'CONFIGURE_DECK', deckConfig: want });
  }, [following, players.length, state.deckConfig]);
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
    setChosenPreset(null);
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
        <div role="alert" className="bg-surface border border-danger/50 rounded-3xl p-4 text-sm text-ink space-y-3">
          <p>{t('The Game Master removed you from this room. Ask them for a fresh invite to rejoin.')}</p>
          <button
            type="button"
            onClick={onLeave}
            className="h-11 px-5 rounded-2xl bg-raised hover:bg-line text-sm font-semibold text-ink transition"
          >
            {t('Back to start')}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Roster */}
        <section
          aria-labelledby="roster-heading"
          className="lg:col-span-5 bg-surface border border-transparent rounded-3xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="roster-heading" className="font-display text-xl font-extrabold text-ink">
              {players.length === 1
                ? t('{count} Player Joined', { count: players.length })
                : t('{count} Players Joined', { count: players.length })}
            </h2>
            <button
              type="button"
              onClick={onOpenShare}
              className="h-10 px-4 rounded-full bg-accent/20 hover:bg-accent/30 text-accent-ink text-sm font-bold flex items-center gap-1.5 transition shrink-0"
            >
              <QrCode className="w-4 h-4" />
              {t('Invite')}
            </button>
          </div>

          {isHost ? (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                {state.mode !== 'NO_GM' ? (
                  <button
                    type="button"
                    onClick={() => onGmAction({ type: 'SET_MODE', mode: 'NO_GM' })}
                    className="h-10 px-3.5 rounded-full bg-raised hover:bg-line text-ink text-sm font-semibold flex items-center gap-1.5 transition"
                  >
                    <UserPlus className="w-4 h-4" />
                    {t('Join as a player')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onGmAction({ type: 'SET_MODE', mode: 'GM' })}
                    className="h-10 px-3.5 rounded-full bg-raised hover:bg-line text-ink text-sm font-semibold flex items-center gap-1.5 transition"
                  >
                    {t('Stop playing')}
                  </button>
                )}
                <button
                  type="button"
                  aria-label={t('How playing as host works')}
                  aria-expanded={showHostPlayInfo}
                  aria-controls="host-play-info"
                  onClick={() => setShowHostPlayInfo((v) => !v)}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-raised transition shrink-0"
                >
                  <Info className="w-4 h-4" />
                </button>
              </div>
              {showHostPlayInfo && (
                <p id="host-play-info" className="text-xs text-muted bg-raised rounded-2xl px-3.5 py-2.5 leading-relaxed">
                  {t(
                    "You get a card like everyone else, and this phone runs the night for the table: it reads each step and the server keeps every secret. Nobody is the Game Master. Tap 'Stop playing' to go back to running the game."
                  )}
                </p>
              )}
            </div>
          ) : state.mode === 'NO_GM' ? (
            <p className="text-xs font-medium text-accent-ink">{t('Everyone plays: no Game Master this game.')}</p>
          ) : null}

          {players.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">
              {t('Waiting for friends to join room')}{' '}
              <strong className="tabular-nums text-accent-ink">{state.roomCode}</strong>…
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-1.5 max-h-80 overflow-y-auto">
              {players.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-1 pl-3 pr-1 h-12 rounded-2xl bg-raised"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`w-2 h-2 rounded-full shrink-0 ${p.connected ? 'bg-good' : 'bg-line'}`}
                    />
                    <span className={`text-sm truncate ${p.connected ? 'text-ink' : 'text-muted'}`}>{p.name}</span>
                    {p.id === myId && (
                      <span className="px-2 py-0.5 rounded-full bg-accent/15 text-accent-ink text-xs font-medium shrink-0">
                        {t('You')}
                      </span>
                    )}
                    {!p.connected && <span className="text-xs text-muted shrink-0">{t('offline')}</span>}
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
                        className="h-10 px-2.5 rounded-lg bg-danger-deep text-ink text-sm font-medium shrink-0"
                      >
                        {t('Remove')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmKick(p.id)}
                        aria-label={t('Remove {name}', { name: p.name })}
                        className="w-10 h-10 rounded-lg flex items-center justify-center text-muted hover:text-danger-ink hover:bg-surface transition shrink-0"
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
          className="lg:col-span-7 bg-surface border border-transparent rounded-3xl p-5 space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <h2 id="deck-heading" className="font-display text-xl font-extrabold text-ink">
              {isHost ? t('Choose the Roles') : t('Roles in This Game')}
            </h2>
            <div className={`text-sm font-semibold shrink-0 ${meterTone}`}>{meterLabel}</div>
          </div>

          {/* Balance Gauge */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-medium">
              <span className="text-danger-ink">{t('Favors Werewolves')}</span>
              <span className="text-good-ink">{t('Favors Village')}</span>
            </div>
            <div
              role="meter"
              aria-label={t('Deck balance')}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              aria-valuetext={meterLabel}
              className="h-2.5 w-full rounded-full bg-raised overflow-hidden relative"
            >
              <div className="absolute inset-y-0 left-1/2 w-px bg-ink/30 z-10" />
              <div
                className="h-full bg-gradient-to-r from-danger via-accent to-good transition-[width] duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {isHost && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-muted">{t('Quick start')}</h3>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => {
                  const pt = presetText(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={activePreset === p.id}
                      title={pt.description}
                      onClick={() => {
                        setChosenPreset(p.id);
                        onGmAction({ type: 'CONFIGURE_DECK', deckConfig: deckForPreset(p, players.length) });
                      }}
                      className={`h-10 px-4 rounded-full border text-sm font-semibold transition ${
                        activePreset === p.id
                          ? 'bg-accent text-white border-accent'
                          : 'bg-raised border-transparent text-ink hover:bg-line'
                      }`}
                    >
                      {pt.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-sm text-muted">{presetNote}</p>
            </div>
          )}

          {/* Werewolf Count */}
          <div className="flex items-center justify-between gap-3 py-3 border-y border-line">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={ROLES.werewolf.img}
                alt=""
                className="w-11 h-14 rounded-lg object-cover border border-line shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="font-display font-bold text-ink">{t('Werewolves')}</span>
                  <button
                    type="button"
                    onClick={() => onInspectRole('werewolf')}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-muted hover:text-accent-ink hover:bg-surface"
                    aria-label={t('Explain {role}', { role: role('werewolf') })}
                  >
                    <Info className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-muted">{t('Hunt together each night')}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isHost && (
                <button
                  type="button"
                  disabled={state.deckConfig.werewolf <= MIN_WOLVES}
                  onClick={() => updateDeck({ werewolf: Math.max(MIN_WOLVES, state.deckConfig.werewolf - 1) })}
                  aria-label={t('One fewer Werewolf')}
                  className="w-10 h-10 rounded-xl bg-surface border border-transparent hover:border-danger text-ink flex items-center justify-center disabled:text-muted disabled:hover:border-line disabled:cursor-not-allowed"
                >
                  <Minus className="w-4 h-4" />
                </button>
              )}
              <span aria-live="polite" className="w-7 text-center tabular-nums font-semibold text-ink tabular-nums">
                {state.deckConfig.werewolf}
              </span>
              {isHost && (
                <button
                  type="button"
                  disabled={state.deckConfig.werewolf >= MAX_WOLVES}
                  onClick={() => updateDeck({ werewolf: Math.min(MAX_WOLVES, state.deckConfig.werewolf + 1) })}
                  aria-label={t('One more Werewolf')}
                  className="w-10 h-10 rounded-xl bg-surface border border-transparent hover:border-danger text-ink flex items-center justify-center disabled:text-muted disabled:hover:border-line disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {!tooFew && (wolves !== suggestedWolves || startsLevel) && (
            <div className="-mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className={startsLevel ? 'text-danger-ink' : 'text-muted'}>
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
                  className="h-10 px-3 rounded-xl bg-raised border border-transparent hover:bg-line text-sm text-ink shrink-0"
                >
                  {t('Use {count}', { count: suggestedWolves })}
                </button>
              )}
            </div>
          )}

          {/* Special Roles */}
          <ul className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-4 divide-y divide-line sm:divide-y-0">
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
                    className="flex items-center gap-2.5 text-left flex-1 min-w-0 p-1 rounded-xl disabled:cursor-default enabled:hover:bg-ground transition"
                  >
                    <img
                      src={r.img}
                      alt=""
                      className={`w-10 h-13 rounded object-cover border border-line shrink-0 transition ${
                        active ? '' : 'grayscale brightness-75'
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm font-medium truncate ${active ? 'text-ink' : 'text-muted'}`}>
                        {label}
                      </span>
                      <span className="block text-xs text-muted truncate">{timing}</span>
                    </span>
                    {isHost ? (
                      <span
                        aria-hidden="true"
                        className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                          active ? 'bg-accent border-accent text-white' : 'border-muted/60 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    ) : (
                      <span className={`text-xs shrink-0 ${active ? 'text-accent-ink' : 'text-muted'}`}>
                        {active ? t('In play') : t('Off')}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onInspectRole(r.id)}
                    aria-label={t('Explain {role}', { role: label })}
                    className="w-10 h-10 rounded-xl hover:bg-surface flex items-center justify-center text-muted hover:text-accent-ink shrink-0"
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
            className="w-full h-12 rounded-2xl bg-raised hover:bg-line text-sm font-semibold text-ink transition"
          >
            {showMore
              ? t('Show fewer roles')
              : expansionInPlay > 0
                ? t('More roles ({count}) · {inPlay} in play', { count: expansion.length, inPlay: expansionInPlay })
                : t('More roles ({count})', { count: expansion.length })}
          </button>

          {/* Table rules */}
          <div className="pt-4 border-t border-line space-y-4">
            <button
              type="button"
              aria-expanded={showRules}
              onClick={() => setShowRules((v) => !v)}
              className="w-full h-11 px-3 rounded-xl border border-line text-sm text-ink hover:border-accent/50 flex items-center justify-between gap-2 transition"
            >
              <span>
                {changedRules > 0
                  ? t('Table rules · {count} changed', { count: changedRules })
                  : t('Table rules')}
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`w-4 h-4 text-muted shrink-0 transition-transform ${showRules ? 'rotate-180' : ''}`}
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
                          ? 'bg-accent text-white border-accent'
                          : 'bg-raised border-transparent text-ink hover:border-accent/50'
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
                          ? 'bg-accent text-white border-accent'
                          : 'bg-raised border-transparent text-ink hover:border-accent/50'
                      }`}
                    >
                      {t('Vietnamese table')}
                    </button>
                  </div>
                ) : isOfficialRules || isVietnameseRules ? (
                  <p className="text-xs font-medium text-accent-ink px-2">
                    {isOfficialRules ? t('Official rules') : t('Vietnamese table')}
                  </p>
                ) : null}

                {TABLE_RULE_GROUPS.map((group) => {
                  const rules = visibleRules.filter((def) => def.group === group.id);
                  if (rules.length === 0) return null;
                  return (
                    <div key={group.id} className="space-y-1">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted px-2 pt-1">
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
                                  <span className="block text-sm font-medium text-ink">{t(def.label)}</span>
                                  {def.help && <span className="block text-xs text-muted">{t(def.help)}</span>}
                                </span>
                                <span
                                  className={`text-xs shrink-0 text-right ${isChanged ? 'text-accent-ink font-medium' : 'text-muted'}`}
                                >
                                  {selectedOption ? t(selectedOption.label) : String(current)}
                                </span>
                              </div>
                            );
                          }
                          return (
                            <div key={def.key} className="p-2 rounded-lg space-y-2">
                              <div>
                                <span className="block text-sm font-medium text-ink">{t(def.label)}</span>
                                {def.help && <span className="block text-xs text-muted">{t(def.help)}</span>}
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
                                          ? 'bg-accent text-white border-accent'
                                          : 'bg-raised border-transparent text-ink hover:border-accent/50'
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
                            className="w-full flex items-center justify-between gap-3 text-left p-2 rounded-xl disabled:cursor-default enabled:hover:bg-raised transition"
                          >
                            <span className="min-w-0 flex-1">
                              <span className={`block text-sm font-medium ${checked ? 'text-ink' : 'text-muted'}`}>
                                {t(def.label)}
                              </span>
                              {def.help && <span className="block text-xs text-muted">{t(def.help)}</span>}
                            </span>
                            {isHost ? (
                              <span
                                aria-hidden="true"
                                className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${
                                  checked
                                    ? 'bg-accent border-accent text-white'
                                    : 'border-muted/60 text-transparent'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </span>
                            ) : (
                              <span className={`text-xs shrink-0 ${checked ? 'text-accent-ink' : 'text-muted'}`}>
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
          <div className="pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-muted space-y-1">
              <p>
                {t('Plus')}{' '}
                <strong className="text-ink">
                  {deck.villagersNeeded === 1
                    ? t('{count} Simple Villager', { count: deck.villagersNeeded })
                    : t('{count} Simple Villagers', { count: deck.villagersNeeded })}
                </strong>
                {state.deckConfig.thief && (
                  <span className="text-accent-ink"> {t('and 2 spare cards for the Thief')}</span>
                )}
                .
              </p>
              {isHost && blocker && (
                <p id="deal-blocker" className="text-danger-ink font-medium">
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
                className="w-full sm:w-auto h-14 px-6 rounded-2xl bg-accent text-white font-bold text-base shadow-glow hover:brightness-110 disabled:shadow-none disabled:bg-raised disabled:text-muted disabled:cursor-not-allowed disabled:hover:brightness-100 transition flex items-center justify-center gap-2 shrink-0"
              >
                <Shuffle className="w-4 h-4" />
                {t('Deal the cards')}
              </button>
            ) : (
              <p className="text-xs text-accent-ink font-medium">
                {state.mode === 'NO_GM'
                  ? t('Waiting for the host to deal roles…')
                  : t('Waiting for the Game Master to deal roles…')}
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
