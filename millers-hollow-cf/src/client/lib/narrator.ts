/** Reads the night aloud with the browser's built-in voice, so the GM can keep their eyes closed too. */

export const NARRATE_KEY = 'mh_narrate';

export function canNarrate() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function pickVoice(lang: 'en' | 'vi'): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  if (lang === 'vi') {
    return voices.find((v) => v.lang.toLowerCase().replace('_', '-').startsWith('vi')) ?? null;
  }
  return (
    voices.find((v) => v.lang === 'en-GB') ??
    voices.find((v) => v.lang.startsWith('en') && v.localService) ??
    voices.find((v) => v.lang.startsWith('en')) ??
    null
  );
}

/** Replaces whatever is being read with these lines, spoken one after another. */
export function narrate(lines: string[], lang: 'en' | 'vi' = 'en') {
  if (!canNarrate()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const voice = pickVoice(lang);
  for (const text of lines) {
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    // Without a Vietnamese voice installed, the lang tag still asks the browser for one.
    u.lang = voice?.lang ?? (lang === 'vi' ? 'vi-VN' : 'en-GB');
    u.rate = 0.88;
    u.pitch = 0.9;
    synth.speak(u);
  }
}

export function stopNarration() {
  if (canNarrate()) window.speechSynthesis.cancel();
}
