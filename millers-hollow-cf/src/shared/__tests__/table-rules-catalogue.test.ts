import { describe, expect, it } from 'vitest';
import { VI } from '../i18n/vi';
import { TABLE_RULE_DEFAULTS, TABLE_RULE_DEFS, VN_TABLE_PRESET } from '../tableRules';
import type { TableRules } from '../types';

describe('table rules catalogue', () => {
  it('matches TABLE_RULE_DEFAULTS keys in both directions with no duplicates', () => {
    const defKeys = TABLE_RULE_DEFS.map((d) => d.key);
    const defaultKeys = Object.keys(TABLE_RULE_DEFAULTS);
    expect(new Set(defKeys).size).toBe(defKeys.length);
    expect([...defKeys].sort()).toEqual([...defaultKeys].sort());
  });

  it('includes the default value in every option list', () => {
    for (const def of TABLE_RULE_DEFS) {
      const defaultValue = TABLE_RULE_DEFAULTS[def.key];
      if (def.options) {
        expect(def.options.length, def.key).toBeGreaterThan(0);
        expect(
          def.options.map((o) => o.value),
          def.key
        ).toContain(defaultValue);
      } else {
        expect(typeof defaultValue, def.key).toBe('boolean');
      }
    }
  });

  it('has a Vietnamese translation for every rule label, help text, and option label', () => {
    const missing: string[] = [];
    for (const def of TABLE_RULE_DEFS) {
      if (!VI[def.label]) missing.push(`${def.key}.label: ${def.label}`);
      if (def.help.trim() && !VI[def.help]) missing.push(`${def.key}.help: ${def.help}`);
      for (const opt of def.options ?? []) {
        if (!VI[opt.label]) missing.push(`${def.key}.option(${String(opt.value)}): ${opt.label}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('uses only valid keys and values in VN_TABLE_PRESET', () => {
    const defsByKey = new Map(TABLE_RULE_DEFS.map((d) => [d.key, d]));
    for (const [key, value] of Object.entries(VN_TABLE_PRESET) as [keyof TableRules, unknown][]) {
      const def = defsByKey.get(key);
      expect(def, `unknown preset key: ${key}`).toBeDefined();
      if (!def) continue;
      if (def.options) {
        expect(
          def.options.map((o) => o.value),
          `${key}=${String(value)}`
        ).toContain(value);
      } else {
        expect(typeof value, `${key}=${String(value)}`).toBe('boolean');
      }
    }
  });
});
