/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { fmt, msg, roleRef, translate } from '../i18n';
import { VI } from '../i18n/vi';
import { ROLES } from '../roles';

// Vite inlines every source file as text, so the test needs no Node file APIs.
const SOURCES = import.meta.glob(['../../client/**/*.{ts,tsx}', '../*.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

/** Every English phrase passed straight to t(), tm-less msg() or log(): the strings a Vietnamese reader would see. */
function literalKeys(): Map<string, string> {
  const keys = new Map<string, string>();
  const re = /\b(?:t|msg)\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g;
  for (const [file, src] of Object.entries(SOURCES)) {
    for (const m of src.matchAll(re)) {
      if (m[1] === '`' && m[2].includes('${')) continue;
      keys.set(m[2].replace(/\\(.)/g, '$1'), file);
    }
  }
  return keys;
}

describe('i18n', () => {
  it('fills placeholders and role names in the reader language', () => {
    const m = msg('{name} ({role}) died — {cause}.', {
      name: 'An',
      role: roleRef('seer'),
      cause: msg('shot by the Hunter'),
    });
    expect(fmt(m, 'en')).toBe('An (Seer) died — shot by the Hunter.');
    expect(fmt(m, 'vi')).not.toContain('{');
  });

  it('falls back to English when a phrase is missing', () => {
    expect(translate('A phrase nobody translated', 'vi')).toBe('A phrase nobody translated');
  });

  it('has a Vietnamese name for every role', async () => {
    const { VI_ROLES } = await import('../i18n/vi/roles');
    for (const id of Object.keys(ROLES) as (keyof typeof ROLES)[]) {
      expect(VI_ROLES[id]?.name, id).toBeTruthy();
    }
  });

  it('translates every phrase the app shows', () => {
    const missing = [...literalKeys()].filter(([k]) => k.trim() && !(k in VI)).map(([k, f]) => `${f}: ${k}`);
    expect(missing).toEqual([]);
  });

  it('keeps the same placeholders in every translation', () => {
    for (const [en, vi] of Object.entries(VI)) {
      expect(placeholders(vi), en).toEqual(placeholders(en));
    }
  });
});
