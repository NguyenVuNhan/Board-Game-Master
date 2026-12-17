/** Reads the night aloud with the browser's built-in voice, so the GM can keep their eyes closed too. */

export const NARRATE_KEY = 'mh_narrate';

export function canNarrate() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

let cachedVoices: SpeechSynthesisVoice[] = [];
let listenerAttached = false;
let narrateSeq = 0;
const listeners = new Set<() => void>();

function refreshVoices(): SpeechSynthesisVoice[] {
  if (!canNarrate()) return [];
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) {
    cachedVoices = voices;
  }
  return cachedVoices;
}

function ensureVoicesListener() {
  if (!canNarrate() || listenerAttached) return;
  listenerAttached = true;
  window.speechSynthesis.addEventListener('voiceschanged', () => {
    refreshVoices();
    for (const cb of listeners) cb();
  });
}

if (canNarrate()) {
  refreshVoices();
  ensureVoicesListener();
}

export function onVoicesChanged(cb: () => void): () => void {
  ensureVoicesListener();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function isVietnameseVoice(v: SpeechSynthesisVoice): boolean {
  if (v.lang.toLowerCase().replace('_', '-').startsWith('vi')) return true;
  const name = v.name.toLowerCase();
  return name.includes('vietnam') || name.includes('tiếng việt');
}

function pickVoice(lang: 'en' | 'vi'): SpeechSynthesisVoice | null {
  const voices = refreshVoices();
  if (lang === 'vi') {
    return (
      voices.find((v) => isVietnameseVoice(v) && v.localService) ??
      voices.find((v) => isVietnameseVoice(v)) ??
      null
    );
  }
  return (
    voices.find((v) => v.lang === 'en-GB') ??
    voices.find((v) => v.lang.startsWith('en') && v.localService) ??
    voices.find((v) => v.lang.startsWith('en')) ??
    null
  );
}

/**
 * Reports whether a voice for `lang` is available.
 * Returns `null` while the browser has not finished loading voices yet.
 */
export function hasVoiceFor(lang: 'en' | 'vi'): boolean | null {
  if (!canNarrate()) return false;
  const voices = refreshVoices();
  if (voices.length === 0) return null;
  return pickVoice(lang) !== null;
}

function speakLines(lines: string[], lang: 'en' | 'vi') {
  const synth = window.speechSynthesis;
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

/** Replaces whatever is being read with these lines, spoken one after another. */
export function narrate(lines: string[], lang: 'en' | 'vi' = 'en') {
  if (!canNarrate()) return;
  const seq = ++narrateSeq;
  const synth = window.speechSynthesis;
  synth.cancel();

  if (refreshVoices().length > 0) {
    speakLines(lines, lang);
    return;
  }

  ensureVoicesListener();
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    window.clearTimeout(timer);
    unsub();
    if (seq === narrateSeq) {
      speakLines(lines, lang);
    }
  };
  const unsub = onVoicesChanged(finish);
  const timer = window.setTimeout(finish, 1000);
}

export function stopNarration() {
  narrateSeq++;
  if (canNarrate()) window.speechSynthesis.cancel();
}
