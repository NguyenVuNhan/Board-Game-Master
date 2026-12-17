# Miller's Hollow — Multiplayer Tabletop Companion

Real-time multi-device companion web app for **The Werewolves of Miller's Hollow**, built on **Cloudflare Workers with Static Assets + SQLite Durable Objects (`partyserver`)** (runs on the **Workers Free plan**).

## Features
- **Shareable Rooms (QR + Room Code):** First user to enter a room becomes Game Master (GM); friends join on their phones with automatic `localStorage` reconnect tokens.
- **Anti-Cheat Server-Side Role Projection:** Alive players' roles, Witch potion status, and pending night targets are stripped on the server before broadcasting to player sockets.
- **Guided GM Console:** Night 1 & Night N wake-up script stepper, **Dead — Bluff Call** indicators, Witch Heal/Poison tracking, Little Girl caught override, Thief `+2` spare cards, automated **Lover → Hunter → Captain** death chains, Day/Defense countdown timer (Durable Object Alarms), and SQLite-backed **One-Tap Undo**.
- **Candlelit Woodcut UI:** All 9 custom WebP role illustrations (`public/cards/`), 3D **Hold-to-Reveal** player card (auto-hides on tab switch), **Role Grimoire (`i`)** drawer, live **Balance Meter**, procedural Web Audio **Night Ambience**, and **Post-Game Chronicle**.

## Quick Start

```bash
npm install
npm test        # Run Vitest rule engine & anti-cheat projection tests
npm run dev     # Starts Vite + local Cloudflare Worker & Durable Objects
```

## Deploy to Cloudflare Workers (Free Plan)

```bash
npx wrangler login
npm run deploy
```

Open the deployed `*.workers.dev` URL, create a room, and share the QR code or room link with friends.

## Recorded narration

Fixed narrator lines can be pre-recorded with ElevenLabs (`eleven_v3`) so the app plays dramatic MP3 clips instead of the browser's speech voice. Lines that include player names stay on the device voice.

Both sets are recorded by hand in Vbee Studio: Vietnamese with the community voice "Ngạn Kể Chuyện", English with "Daniel" (British). `scripts/vbee/<lang>-lines.tsv` holds each clip id with its text and dramatic `<break>` pauses. To re-record:

1. Type the lines into Vbee one per paragraph, starting each line after the first with `<break time=3s/>`. Typed tags become pauses; uploaded `.txt` files keep them as plain text.
2. Generate and download one MP3.
3. Split it with `node scripts/vbee/split.mjs <ffmpeg> <batch.mp3> scripts/vbee/<lang>-lines.tsv public/voice/<lang> public/voice/manifest.json --voice=<label>`. Add `--dry` first to check there are 44 segments with steady ms-per-character; regenerate any odd one on its own. After editing narrator text, regenerate the tsv ids with `npm run voice -- list --lang <lang>`.

1. Set `ELEVENLABS_API_KEY` in your environment or in `millers-hollow-cf/.env.local`.
2. List available voices to pick candidates:
   ```bash
   npm run voice -- voices
   ```
3. Record short samples for candidate voices:
   ```bash
   npm run voice -- samples --lang vi --voices <id1,id2>
   ```
4. Build all clips for a language and update `public/voice/manifest.json`:
   ```bash
   npm run voice -- build --lang vi --voice <voiceId>
   ```
5. Deploy with `npm run deploy`.
