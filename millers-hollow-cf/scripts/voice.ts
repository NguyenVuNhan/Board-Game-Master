import fs from 'node:fs';
import path from 'node:path';
import { fmt, type Lang } from '../src/shared/i18n';
import {
  clipId,
  narrationLines,
  type VoiceLine,
  type VoiceManifest,
  type VoiceMood,
} from '../src/client/lib/voiceLines';

const MODEL_ID = 'eleven_v3';
const OUTPUT_FORMAT = 'mp3_44100_96';
const BASE_URL = 'https://api.elevenlabs.io/v1';

type MoodTags = Record<VoiceMood, string>;

interface ParsedArgs {
  command: string | undefined;
  flags: Record<string, string | boolean>;
}

function parseArgs(argv: string[]): ParsedArgs {
  const [command, ...rest] = argv;
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    if (eq !== -1) {
      flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      continue;
    }
    const key = arg.slice(2);
    const next = rest[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      flags[key] = next;
      i++;
    } else {
      flags[key] = true;
    }
  }
  return { command, flags };
}

function strFlag(flags: Record<string, string | boolean>, key: string): string | undefined {
  const val = flags[key];
  return typeof val === 'string' ? val : undefined;
}

function parseLang(raw: string | undefined): Lang {
  if (raw === 'vi' || raw === 'en') return raw;
  throw new Error(`Invalid or missing --lang (expected "vi" or "en", got ${raw ?? 'none'})`);
}

function getMoodTags(flags: Record<string, string | boolean>): MoodTags {
  return {
    night: strFlag(flags, 'night-tag') ?? '[whispers] ',
    dawn: strFlag(flags, 'dawn-tag') ?? '[dramatic] ',
    plain: strFlag(flags, 'plain-tag') ?? '',
  };
}

function loadApiKey(): string {
  const envKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (envKey) return envKey;

  const envPath = path.resolve(process.cwd(), '.env.local');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const k = line.slice(0, eq).trim();
      if (k !== 'ELEVENLABS_API_KEY') continue;
      let v = line.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (v) return v;
    }
  }

  throw new Error('Missing ELEVENLABS_API_KEY. Set it in your environment or in .env.local.');
}

async function fetchWithRetry(url: string, init: RequestInit, maxRetries = 3): Promise<Response> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetch(url, init);
    if (res.ok) return res;

    const retryable = res.status === 429 || (res.status >= 500 && res.status < 600);
    if (retryable && attempt < maxRetries) {
      const delayMs = 1000 * 2 ** attempt;
      await new Promise((r) => setTimeout(r, delayMs));
      continue;
    }

    const bodyText = await res.text().catch(() => '');
    throw new Error(`ElevenLabs API error ${res.status}: ${bodyText}`);
  }
  throw new Error('Unreachable');
}

async function synthesize(
  apiKey: string,
  voiceId: string,
  lang: Lang,
  text: string,
): Promise<Buffer> {
  const url = `${BASE_URL}/text-to-speech/${encodeURIComponent(voiceId)}?output_format=${OUTPUT_FORMAT}`;
  const res = await fetchWithRetry(url, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text,
      model_id: MODEL_ID,
      language_code: lang,
    }),
  });
  return Buffer.from(await res.arrayBuffer());
}

function cmdList(flags: Record<string, string | boolean>): void {
  const rawLang = strFlag(flags, 'lang');
  const langs: Lang[] = rawLang ? [parseLang(rawLang)] : ['en', 'vi'];

  for (const lang of langs) {
    const lines = narrationLines(lang);
    let chars = 0;
    console.log(`\n=== ${lang.toUpperCase()} ===`);
    for (const line of lines) {
      chars += line.text.length;
      console.log(`${line.id} [${line.mood}] ${line.text}`);
    }
    console.log(`Total (${lang}): ${lines.length} lines, ${chars} characters`);
  }
}

interface ElevenLabsVoice {
  voice_id: string;
  name: string;
  labels?: Record<string, string>;
}

async function cmdVoices(): Promise<void> {
  const apiKey = loadApiKey();
  const res = await fetchWithRetry(`${BASE_URL}/voices`, {
    method: 'GET',
    headers: { 'xi-api-key': apiKey },
  });
  const data = (await res.json()) as { voices?: ElevenLabsVoice[] };
  for (const v of data.voices ?? []) {
    const labels = v.labels ?? {};
    const details = [labels.gender, labels.accent, labels.description].filter(Boolean).join(', ');
    console.log(`${v.voice_id} | ${v.name}${details ? ` | ${details}` : ''}`);
  }
}

function pickSampleLines(lang: Lang, customText?: string): VoiceLine[] {
  if (customText) {
    return [{ id: clipId(lang, customText), text: customText, mood: 'plain' }];
  }
  const all = narrationLines(lang);
  const byId = new Map(all.map((l) => [l.id, l]));

  const nightOpenerId = clipId(
    lang,
    fmt("Night falls on Miller's Hollow. Everyone, close your eyes.", lang),
  );
  const wakeUpId = clipId(lang, fmt('Village, wake up.', lang));
  const werewolvesLine = all.find(
    (l) =>
      l.id !== nightOpenerId &&
      l.mood === 'night' &&
      (l.text.toLowerCase().includes('werewolves') || l.text.toLowerCase().includes('ma sói')),
  );

  const picked = [byId.get(nightOpenerId), werewolvesLine, byId.get(wakeUpId)].filter(
    (x): x is VoiceLine => Boolean(x),
  );
  return picked.length > 0 ? picked : all.slice(0, 3);
}

async function cmdSamples(flags: Record<string, string | boolean>): Promise<void> {
  const apiKey = loadApiKey();
  const lang = parseLang(strFlag(flags, 'lang') ?? 'vi');
  const rawVoices = strFlag(flags, 'voices');
  if (!rawVoices) {
    throw new Error('Missing --voices <id1,id2,...>');
  }
  const voiceIds = rawVoices
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (voiceIds.length === 0) {
    throw new Error('No voice IDs provided in --voices');
  }

  const tags = getMoodTags(flags);
  const lines = pickSampleLines(lang, strFlag(flags, 'text'));
  const outDir = path.resolve(process.cwd(), 'voice-samples', lang);
  fs.mkdirSync(outDir, { recursive: true });

  for (const voiceId of voiceIds) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const payloadText = `${tags[line.mood]}${line.text}`;
      const audio = await synthesize(apiKey, voiceId, lang, payloadText);
      const outPath = path.join(outDir, `${voiceId}-${i + 1}.mp3`);
      fs.writeFileSync(outPath, audio);
      console.log(path.relative(process.cwd(), outPath));
    }
  }
}

function readManifest(manifestPath: string): VoiceManifest {
  if (!fs.existsSync(manifestPath)) return { langs: {} };
  try {
    const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as VoiceManifest;
    return { langs: parsed.langs ?? {} };
  } catch {
    return { langs: {} };
  }
}

function writeManifest(manifestPath: string, manifest: VoiceManifest): void {
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
}

function listExistingIds(langDir: string): string[] {
  if (!fs.existsSync(langDir)) return [];
  return fs
    .readdirSync(langDir)
    .filter((f) => f.endsWith('.mp3'))
    .map((f) => f.slice(0, -4))
    .sort();
}

async function cmdBuild(flags: Record<string, string | boolean>): Promise<void> {
  const apiKey = loadApiKey();
  const lang = parseLang(strFlag(flags, 'lang'));
  const voiceId = strFlag(flags, 'voice');
  if (!voiceId) {
    throw new Error('Missing --voice <voiceId>');
  }
  const force = Boolean(flags.force);
  const tags = getMoodTags(flags);

  const langDir = path.resolve(process.cwd(), 'public', 'voice', lang);
  const manifestPath = path.resolve(process.cwd(), 'public', 'voice', 'manifest.json');
  fs.mkdirSync(langDir, { recursive: true });

  const manifest = readManifest(manifestPath);
  const prevVoice = manifest.langs[lang]?.voiceId;
  const voiceChanged = Boolean(prevVoice && prevVoice !== voiceId);

  const lines = narrationLines(lang);
  const validIds = new Set(lines.map((l) => l.id));

  let removed = 0;
  for (const file of fs.readdirSync(langDir)) {
    if (!file.endsWith('.mp3')) continue;
    const id = file.slice(0, -4);
    if (!validIds.has(id)) {
      fs.unlinkSync(path.join(langDir, file));
      removed++;
    }
  }

  let recorded = 0;
  let kept = 0;

  for (const line of lines) {
    const clipPath = path.join(langDir, `${line.id}.mp3`);
    const needsRecord = force || voiceChanged || !fs.existsSync(clipPath);
    if (!needsRecord) {
      kept++;
      continue;
    }

    const payloadText = `${tags[line.mood]}${line.text}`;
    const audio = await synthesize(apiKey, voiceId, lang, payloadText);
    fs.writeFileSync(clipPath, audio);
    recorded++;

    manifest.langs[lang] = {
      voiceId,
      model: MODEL_ID,
      ids: listExistingIds(langDir),
    };
    writeManifest(manifestPath, manifest);
  }

  manifest.langs[lang] = {
    voiceId,
    model: MODEL_ID,
    ids: listExistingIds(langDir),
  };
  writeManifest(manifestPath, manifest);

  console.log(`Build (${lang}): recorded=${recorded}, kept=${kept}, removed=${removed}`);
}

async function main(): Promise<void> {
  const { command, flags } = parseArgs(process.argv.slice(2));
  switch (command) {
    case 'list':
      cmdList(flags);
      break;
    case 'voices':
      await cmdVoices();
      break;
    case 'samples':
      await cmdSamples(flags);
      break;
    case 'build':
      await cmdBuild(flags);
      break;
    default:
      console.error(
        'Usage: npm run voice -- <list|voices|samples|build> [flags]\n' +
          '  list [--lang vi|en]\n' +
          '  voices\n' +
          '  samples --lang vi|en --voices <id1,id2,...> [--text "<line>"]\n' +
          '  build --lang vi|en --voice <voiceId> [--force]',
      );
      process.exitCode = 1;
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
