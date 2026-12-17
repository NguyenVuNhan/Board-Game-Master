import { fmt, roleText, type Lang } from '../../shared/i18n';
import { NIGHT_1_ORDER, NIGHT_N_ORDER } from '../../shared/roles';
import type { NightStep } from '../../shared/types';
import { stepInfo, tableScript, type RoleFn, type TFn } from './nightScript';

/**
 * Pre-recorded narration. Every fixed line the narrator can say is recorded once per language
 * (scripts/voice.ts) and served from /voice/<lang>/<id>.mp3. A line's id hashes its exact text,
 * so a reworded translation simply has no clip until the script is run again, and the device
 * voice reads it meanwhile. Lines with player names are never recorded.
 */

/** How a line should be performed; the generation script maps it to a delivery tag. */
export type VoiceMood = 'night' | 'dawn' | 'plain';

export interface VoiceLine {
  id: string;
  text: string;
  mood: VoiceMood;
}

/** Shape of public/voice/manifest.json. */
export interface VoiceManifest {
  /** Per language: the clip ids that exist under /voice/<lang>/. */
  langs: Partial<Record<Lang, { voiceId: string; model: string; ids: string[] }>>;
}

export const VOICE_BASE = '/voice';

/** FNV-1a (32-bit) over "lang|text": stable in the browser and in Node, no crypto needed. */
export function clipId(lang: Lang, text: string): string {
  const s = `${lang}|${text.trim()}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function clipUrl(lang: Lang, id: string): string {
  return `${VOICE_BASE}/${lang}/${id}.mp3`;
}

/** Every fixed line the GM console and the table face can narrate, in one language. */
export function narrationLines(lang: Lang): VoiceLine[] {
  const t: TFn = (s, p) => fmt(s, lang, p);
  const role: RoleFn = (id, field = 'name') => roleText(id, field, lang);
  const out = new Map<string, VoiceLine>();
  const add = (text: string, mood: VoiceMood) => {
    const id = clipId(lang, text);
    if (text.trim() && !out.has(id)) out.set(id, { id, text: text.trim(), mood });
  };

  add(t("Night falls on Miller's Hollow. Everyone, close your eyes."), 'night');
  add(t("The sun rises over Miller's Hollow. Everyone, open your eyes."), 'dawn');
  add(t('Village, wake up.'), 'dawn');
  add(t('The vote is in.'), 'plain');
  add(t('Narration is on.'), 'plain');

  const steps = new Set<NightStep>([...NIGHT_1_ORDER, ...NIGHT_N_ORDER, 'hunter', 'lovers', 'charmed']);
  const potions = { healUsed: false, poisonUsed: false };
  for (const step of steps) {
    for (const noKill of [false, true]) {
      const gm = stepInfo(step, potions, t, role, noKill);
      add(gm.script, 'night');
      add(gm.closer, 'night');
      const table = tableScript(step, t, role, noKill);
      add(table.script, 'night');
      add(table.closer, 'night');
    }
  }
  return [...out.values()];
}
