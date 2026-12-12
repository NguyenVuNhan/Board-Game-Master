/** Reads the night aloud with the browser's built-in voice, so the GM can keep their eyes closed too. */

export const NARRATE_KEY = 'mh_narrate';

export function canNarrate() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang === 'en-GB') ??
    voices.find((v) => v.lang.startsWith('en') && v.localService) ??
    voices.find((v) => v.lang.startsWith('en')) ??
    null
  );
}

/** Replaces whatever is being read with these lines, spoken one after another. */
export function narrate(lines: string[]) {
  if (!canNarrate()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const voice = pickVoice();
  for (const text of lines) {
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.rate = 0.88;
    u.pitch = 0.9;
    synth.speak(u);
  }
}

export function stopNarration() {
  if (canNarrate()) window.speechSynthesis.cancel();
}
