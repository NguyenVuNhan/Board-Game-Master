import { describe, expect, it } from 'vitest';
import { deckForPreset, matchingPreset, PRESETS } from '../../client/lib/presets';
import { computeDeckAndBalance } from '../roles';

describe('deck presets', () => {
  it('always fit the table with at least one simple villager', () => {
    for (const p of PRESETS) {
      for (const n of [4, 6, 8, 12, 18]) {
        const deck = computeDeckAndBalance(n, deckForPreset(p, n));
        expect(deck.overCapacity).toBe(false);
        expect(deck.villagersNeeded).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('use the recommended wolf count and are recognised once applied', () => {
    const classic = PRESETS.find((p) => p.id === 'classic')!;
    const cfg = deckForPreset(classic, 12);
    expect(cfg.werewolf).toBe(3);
    expect(matchingPreset(cfg, 12)).toBe('classic');
    expect(matchingPreset({ ...cfg, thief: true }, 12)).toBeNull();
  });
});
