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
