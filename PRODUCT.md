# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A group of friends playing a social-deduction werewolf game around one table, in a dim room, every device a phone. One of them is the Game Master (GM): their phone runs the night, reads each role's wake-up call, records targets, and resolves deaths. Everyone else holds their phone as a secret role card: they peek at it, put it face down, and look up at the table. Players include Vietnamese speakers (Ma Sói) and English speakers at the same table.

## Product Purpose

Miller's Hollow (app in `millers-hollow-cf/`) is a real-time multi-device companion for The Werewolves of Miller's Hollow. It replaces the physical card deal and the GM's memory: rooms are joined by QR or code, roles are dealt server-side, the GM gets a guided night script and automatic death chains, players get a hold-to-reveal card. Success: the table plays a full game without anyone fumbling with the app, the GM never loses their place, and no player's role leaks.

## Positioning

One phone runs the night; every other phone is a secret card. Server-side role projection means a player's device never holds anyone else's secret, and the GM's script knows every role's rules (bluff calls for dead roles, Witch potions, Lover → Hunter → Captain chains).

## Operating Context

- Played in low light, at night, phones held close and tilted away from neighbours.
- The GM reads aloud from the screen while players have eyes closed; their thumb drives one primary action at a time (bottom bar).
- Players glance at their phone rarely; the app must never light the room up or reveal a role to a neighbour.
- Flow: Home (host / join / recover GM seat, past games) → Lobby (seats, role deck, presets, balance, share QR) → Deal (everyone peeks) → Night steps (GM console) ↔ Day (debate timer, votes, lynch, captain) → Game over (Chronicle, shareable tale).
- Optional procedural night ambience, dawn chime, and spoken narration.

## Capabilities and Constraints

- Stack: React 18 + Tailwind 3 + lucide-react, Vite, Cloudflare Workers + Durable Objects (partyserver). Free plan.
- Per-device language: English or Vietnamese; all copy goes through the i18n layer (`src/shared/i18n`, `useT`). Vietnamese strings run longer and carry diacritics.
- Every existing feature, screen and step must survive a redesign; only the visual world and layout change.
- Anti-cheat: the player view must never show a role other than the player's own; the role guide closes when the tab hides.

## Brand Commitments

- Name: "Miller's Hollow" (Vietnamese UI: Ma Sói terminology per `docs/i18n-glossary.md`).
- The card art set in `millers-hollow-cf/public/cards/` is fixed: hand-engraved woodcut / copperplate etchings on near-black, silver filigree borders with crescent moons, amber lantern key light, accents of crimson (wolves/death), sage (village help), plum (charms/curses). Art direction rules live in `docs/art-prompts.md`.

## Evidence on Hand

- 30 role card WebPs, card back, death card, dawn and night banners, village and pack victory banners (`public/cards/`).
- No testimonials, player counts or press exist; do not invent any.

## Product Principles

1. The table comes first: the app is a prop at a physical game, never the centre of attention.
2. Secrets are sacred: nothing on a player's screen can leak a role, by layout, colour, length, or light.
3. The GM never loses their place: one obvious next action, always under the thumb.
4. The art is the world: the UI lives in the same world as the engraved cards rather than framing them as content.

## Accessibility & Inclusion

Readable in dim light without glare; touch targets sized for one thumb; reduced-motion respected; bilingual EN/VI with longer Vietnamese strings.
