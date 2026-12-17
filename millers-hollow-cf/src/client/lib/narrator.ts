/**
 * Reads the night aloud using pre-recorded clips when available, falling back
 * to the browser's built-in speechSynthesis voice.
 */

import type { Lang } from '../../shared/i18n';
import { clipId, clipUrl, VOICE_BASE, type VoiceManifest } from './voiceLines';

export const NARRATE_KEY = 'mh_narrate';

// 1-sample silent WAV used to unlock HTMLAudioElement on iOS/Android during a user tap.
const SILENT_WAV = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
const MANIFEST_WAIT_MS = 800;
const VOICES_WAIT_MS = 1000;
const PRELOAD_CONCURRENCY = 4;

export function canNarrate() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

let cachedVoices: SpeechSynthesisVoice[] = [];
let listenerAttached = false;
let narrateSeq = 0;
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const cb of listeners) cb();
}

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
    notifyListeners();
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

// --- Manifest & pre-recorded clips ---

let manifest: VoiceManifest | null = null;
let manifestLoaded = false;
let manifestPromise: Promise<void> | null = null;
const manifestIds = new Map<Lang, Set<string>>();

function ensureManifest(): Promise<void> {
  if (manifestLoaded) return Promise.resolve();
  if (manifestPromise) return manifestPromise;
  if (typeof fetch === 'undefined') {
    manifestLoaded = true;
    return Promise.resolve();
  }
  manifestPromise = fetch(`${VOICE_BASE}/manifest.json`)
    .then((res) => (res.ok ? (res.json() as Promise<VoiceManifest>) : null))
    .then((data) => {
      if (data && typeof data === 'object' && data.langs) {
        manifest = data;
        for (const [lang, entry] of Object.entries(data.langs) as [Lang, { ids?: string[] } | undefined][]) {
          if (entry && Array.isArray(entry.ids) && entry.ids.length > 0) {
            manifestIds.set(lang, new Set(entry.ids));
          }
        }
      }
    })
    .catch(() => {
      // Failed fetch = no clips; don't retry within the session.
    })
    .finally(() => {
      manifestLoaded = true;
      notifyListeners();
    });
  return manifestPromise;
}

export function hasRecordedVoice(lang: Lang): boolean {
  const ids = manifestIds.get(lang);
  return ids !== undefined && ids.size > 0;
}

// --- Shared HTMLAudioElement ---

let sharedAudio: HTMLAudioElement | null = null;

function getAudio(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  if (!sharedAudio) {
    sharedAudio = new Audio();
  }
  return sharedAudio;
}

function stopAudio() {
  if (!sharedAudio) return;
  sharedAudio.onended = null;
  sharedAudio.onerror = null;
  sharedAudio.pause();
  try {
    sharedAudio.currentTime = 0;
  } catch {
    // Ignore if no media is loaded yet.
  }
}

/**
 * Call synchronously inside a user tap to unlock audio playback on iOS/Android,
 * and start fetching the voice manifest.
 */
export function unlockAudio() {
  void ensureManifest();
  const audio = getAudio();
  if (!audio) return;
  audio.src = SILENT_WAV;
  const p = audio.play();
  if (p && typeof p.then === 'function') {
    p.then(() => {
      if (audio.src === SILENT_WAV) audio.pause();
    }).catch(() => {});
  }
}

// --- Preloading ---

const preloadedLangs = new Set<Lang>();

export function preloadVoice(lang: Lang) {
  if (preloadedLangs.has(lang) || typeof fetch === 'undefined') return;
  preloadedLangs.add(lang);
  void ensureManifest().then(async () => {
    const ids = manifest?.langs[lang]?.ids;
    if (!ids || ids.length === 0) return;
    let idx = 0;
    const worker = async () => {
      while (idx < ids.length) {
        const id = ids[idx++];
        try {
          await fetch(clipUrl(lang, id), { priority: 'low' } as RequestInit);
        } catch {
          // Ignore preload errors.
        }
      }
    };
    const count = Math.min(PRELOAD_CONCURRENCY, ids.length);
    await Promise.all(Array.from({ length: count }, worker));
  });
}

// --- SpeechSynthesis fallback ---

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

const speaking = new Set<SpeechSynthesisUtterance>();

function speakUtterance(text: string, lang: 'en' | 'vi', seq: number): Promise<void> {
  return new Promise((resolve) => {
    if (seq !== narrateSeq || !canNarrate()) {
      resolve();
      return;
    }
    const synth = window.speechSynthesis;
    const voice = pickVoice(lang);
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    // Without a Vietnamese voice installed, the lang tag still asks the browser for one.
    u.lang = voice?.lang ?? (lang === 'vi' ? 'vi-VN' : 'en-GB');
    u.rate = 0.88;
    u.pitch = 0.9;
    let settled = false;
    // Chrome can drop `end` (notably for an utterance it garbage-collected), which would stall the
    // queue: keep a reference while it plays, and give up waiting after a generous estimate.
    speaking.add(u);
    const guard = window.setTimeout(() => done(), 4000 + text.length * 150);
    const done = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(guard);
      speaking.delete(u);
      resolve();
    };
    u.onend = done;
    u.onerror = done;
    synth.speak(u);
  });
}

function playClip(url: string, seq: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (seq !== narrateSeq) {
      resolve(true);
      return;
    }
    const audio = getAudio();
    if (!audio) {
      resolve(false);
      return;
    }
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      audio.onended = null;
      audio.onerror = null;
      resolve(ok);
    };
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);
    audio.src = url;
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => finish(false));
    }
  });
}

async function playQueue(lines: string[], lang: 'en' | 'vi', seq: number) {
  const ids = manifestIds.get(lang);
  for (const text of lines) {
    if (seq !== narrateSeq) return;
    const id = clipId(lang, text);
    if (ids?.has(id)) {
      const ok = await playClip(clipUrl(lang, id), seq);
      if (seq !== narrateSeq) return;
      if (ok) continue;
    }
    await speakUtterance(text, lang, seq);
  }
}

function waitForVoices(): Promise<void> {
  if (refreshVoices().length > 0) return Promise.resolve();
  ensureVoicesListener();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      unsub();
      resolve();
    };
    const unsub = onVoicesChanged(() => {
      if (refreshVoices().length > 0) finish();
    });
    const timer = window.setTimeout(finish, VOICES_WAIT_MS);
  });
}

function waitForManifest(): Promise<void> {
  if (manifestLoaded) return Promise.resolve();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, MANIFEST_WAIT_MS);
    void ensureManifest().then(finish);
  });
}

/** Replaces whatever is being read with these lines, played one after another. */
export function narrate(lines: string[], lang: 'en' | 'vi' = 'en') {
  if (!canNarrate()) return;
  const seq = ++narrateSeq;
  stopAudio();
  window.speechSynthesis.cancel();

  if (manifestLoaded && refreshVoices().length > 0) {
    void playQueue(lines, lang, seq);
    return;
  }

  void Promise.all([waitForManifest(), waitForVoices()]).then(() => {
    if (seq === narrateSeq) {
      void playQueue(lines, lang, seq);
    }
  });
}

export function stopNarration() {
  narrateSeq++;
  stopAudio();
  if (canNarrate()) window.speechSynthesis.cancel();
}
