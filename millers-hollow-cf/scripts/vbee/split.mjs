// usage: node split.mjs <ffmpeg> <batch.mp3> <lines.tsv> <outDir> <manifest.json> [--dry] [--voice=<label>]
// The language comes from outDir's folder name (public/voice/<lang>).
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const [ffmpeg, input, tsv, outDir, manifestPath] = args;
const dry = args.includes('--dry');
const voiceLabel = (args.find((a) => a.startsWith('--voice=')) ?? '--voice=vbee').slice('--voice='.length);
const lang = path.basename(path.resolve(outDir));
const lines = fs.readFileSync(tsv, 'utf8').trim().split('\n').map((l) => {
  const [id, text] = l.split('\t');
  return { id, text: text.replace(/<break[^>]*>/g, '').replace(/\s+/g, ' ').trim() };
});

const probe = spawnSync(ffmpeg, ['-hide_banner', '-i', input, '-af', 'silencedetect=noise=-40dB:d=2.2', '-f', 'null', '-'], { encoding: 'utf8' });
const log = probe.stderr;
const total = Number(/Duration: (\d+):(\d+):([\d.]+)/.exec(log).slice(1).reduce((a, v, i) => a + Number(v) * [3600, 60, 1][i], 0));
const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));

// speech segments = gaps between long silences
const segs = [];
let cursor = 0;
for (let i = 0; i < starts.length; i++) {
  if (starts[i] - cursor > 0.3) segs.push([cursor, starts[i]]);
  cursor = ends[i] ?? total;
}
if (total - cursor > 0.3) segs.push([cursor, total]);

console.log(`total ${total.toFixed(1)}s, ${segs.length} segments, ${lines.length} lines`);
const rows = segs.map((s, i) => ({ i, dur: s[1] - s[0], chars: lines[i]?.text.length, text: lines[i]?.text.slice(0, 50) }));
for (const r of rows) console.log(`${String(r.i + 1).padStart(2)} ${r.dur.toFixed(2)}s ${String(r.chars).padStart(4)}ch ${(r.dur / (r.chars || 1) * 1000).toFixed(0)}ms/ch  ${r.text}`);
if (segs.length !== lines.length) { console.error('SEGMENT COUNT MISMATCH'); process.exit(1); }
if (dry) process.exit(0);

fs.mkdirSync(outDir, { recursive: true });
const PAD = 0.12;
segs.forEach(([a, b], i) => {
  const from = Math.max(0, a - PAD), to = Math.min(total, b + PAD);
  execFileSync(ffmpeg, ['-y', '-v', 'error', '-ss', from.toFixed(3), '-to', to.toFixed(3), '-i', input,
    '-af', 'afade=t=in:d=0.03,areverse,afade=t=in:d=0.05,areverse',
    '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '64k', path.join(outDir, `${lines[i].id}.mp3`)]);
});
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { langs: {} };
manifest.langs[lang] = { voiceId: voiceLabel, model: 'vbee-studio', ids: lines.map((l) => l.id) };
fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`wrote ${segs.length} clips + manifest`);
