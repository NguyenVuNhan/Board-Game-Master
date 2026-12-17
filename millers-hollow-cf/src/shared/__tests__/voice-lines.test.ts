import { describe, expect, it } from 'vitest';
import { clipId, narrationLines } from '../../client/lib/voiceLines';

describe('pre-recorded narration lines', () => {
  it('gives each line a stable, language-specific id', () => {
    expect(clipId('vi', 'Dân làng, hãy thức dậy.')).toBe(clipId('vi', 'Dân làng, hãy thức dậy. '));
    expect(clipId('vi', 'x')).not.toBe(clipId('en', 'x'));
    expect(clipId('en', 'x')).toMatch(/^[0-9a-f]{8}$/);
  });

  it('lists every fixed line once, in the right language', () => {
    for (const lang of ['en', 'vi'] as const) {
      const lines = narrationLines(lang);
      expect(lines.length).toBeGreaterThan(20);
      expect(new Set(lines.map((l) => l.id)).size).toBe(lines.length);
      for (const l of lines) expect(l.id).toBe(clipId(lang, l.text));
    }
    const vi = narrationLines('vi').map((l) => l.text);
    expect(vi).toContain('Dân làng, hãy thức dậy.');
    expect(vi.some((s) => /close your eyes/i.test(s))).toBe(false);
  });
});
