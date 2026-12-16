import { computeDeckAndBalance, recommendedWolves, type DeckToggle } from '../../shared/roles';
import type { DeckConfig } from '../../shared/types';

export interface DeckPreset {
  id: string;
  label: string;
  description: string;
  /** In priority order: when the table is too small, the last ones are dropped first. */
  roles: DeckToggle[];
}

export const PRESETS: DeckPreset[] = [
  {
    id: 'first',
    label: 'First game',
    description: 'Seer and Witch only. The easiest table to run and to learn.',
    roles: ['seer', 'witch'],
  },
  {
    id: 'classic',
    label: 'Classic',
    description: 'The base box: Seer, Witch, Hunter, Cupid and the Little Girl.',
    roles: ['seer', 'witch', 'hunter', 'cupid', 'little_girl'],
  },
  {
    id: 'allies',
    label: 'Village allies',
    description: 'A stronger village: Defender, Elder, the Sisters and the Scapegoat join the classics.',
    roles: ['seer', 'witch', 'hunter', 'defender', 'elder', 'cupid', 'scapegoat', 'two_sisters'],
  },
  {
    id: 'wild',
    label: 'Wild night',
    description: 'Loyalties shift: Wild Child, Wolf-Hound, Raven, Big Bad Wolf and the Piper.',
    roles: ['seer', 'witch', 'wild_child', 'wolf_hound', 'raven', 'hunter', 'big_bad_wolf', 'piper'],
  },
];

const NO_ROLES: Omit<DeckConfig, 'werewolf'> = {
  seer: false,
  witch: false,
  hunter: false,
  cupid: false,
  little_girl: false,
  thief: false,
  defender: false,
};

/** The preset's deck for this many players, trimmed from the end until every card has a seat. */
export function deckForPreset(preset: DeckPreset, playerCount: number): DeckConfig {
  const seats = Math.max(playerCount, 4);
  const roles = [...preset.roles];
  const build = (): DeckConfig => {
    const cfg: DeckConfig = { ...NO_ROLES, werewolf: recommendedWolves(seats) };
    for (const r of roles) cfg[r] = true;
    return cfg;
  };
  let cfg = build();
  // Leave room for at least one simple villager, so the deck isn't a wall of powers.
  while (roles.length > 0 && computeDeckAndBalance(seats, cfg).villagersNeeded < 1) {
    roles.pop();
    cfg = build();
  }
  return cfg;
}

/** Two decks deal the same cards: same wolf count, same roles switched on. */
export function sameDeck(a: DeckConfig, b: DeckConfig): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof DeckConfig>;
  return [...keys].every((k) => (k === 'werewolf' ? a.werewolf === b.werewolf : Boolean(a[k]) === Boolean(b[k])));
}

/**
 * Which preset the current deck matches, if any. A small table trims several presets to the
 * same deck, so the one the GM tapped (`preferred`) wins whenever the deck still matches it.
 */
export function matchingPreset(cfg: DeckConfig, playerCount: number, preferred?: string | null): string | null {
  const order = preferred ? [...PRESETS.filter((p) => p.id === preferred), ...PRESETS.filter((p) => p.id !== preferred)] : PRESETS;
  for (const p of order) {
    if (sameDeck(deckForPreset(p, playerCount), cfg)) return p.id;
  }
  return null;
}
