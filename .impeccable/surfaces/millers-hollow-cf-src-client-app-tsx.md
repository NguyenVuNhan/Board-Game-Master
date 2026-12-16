---
version: 1
slug: "millers-hollow-cf-src-client-app-tsx"
primary_target: "millers-hollow-cf/src/client/App.tsx"
related_targets: ["millers-hollow-cf/src/client/views"]
---

# Miller's Hollow app (all screens)

Scope: the whole client app (Home, Lobby, Deal, GM console, Player card, Day/vote, Chronicle, drawers, modals). Mode: Operate. Audience and constraints: see PRODUCT.md (phones at a dim table, bilingual EN/VI, card art fixed, every feature kept).

Chosen: the category standard (canon), picked on purpose over a rolled hand and a bolder re-roll. Craft bar: Jackbox-style phone party games (big type, one action at a time) and Linear / Arc (precise type scale, quiet surfaces, crisp states).

Chosen sketch: .impeccable/mocks/decision/canon2.html (390x844, GM night console).

## Direction contract

THESIS: A dark party-game app executed impeccably: the card art is the hero, everything else is a calm rounded surface and one violet action. Refuses the incumbent hairline-bordered slate dashboard with amber everywhere.

OWN-WORLD: Near-black violet-tinted ground (#121216), filled rounded surfaces (#1E1E26, radius 16-20) separated by fill, not borders; one violet accent (#7C3AED fill, #B39DFF on dark) for the primary action, selection and progress; status hues only where they mean something: red for wolves and deaths, green for village help, pink for charms and lovers, gold for the Captain. Be Vietnam Pro throughout (built for Vietnamese diacritics), extra-bold for titles, tabular figures for timers and codes. Pill chips for status, icon + label buttons.

STORY: Players instantly see what to do next: join, peek, wait. The GM always sees which step they are on, what to read aloud, who to tap, and one big button to advance.

FIRST VIEWPORT: GM night: header with brand and pill room code; step card (role art thumbnail left, chip "Night 2 · Step 3 of 7", role name ~26-28px extra-bold, wake call); thin violet progress bar; two-column grid of player cards (name, role, state; selected = violet outline; dead = faded); full-width 56px violet primary pinned under the thumb.

FORM: canon card from a bolder re-roll round; seed: seed:c578863706a8b9e0. Signature interaction: the step card + progress bar advancing with the big bottom button; the player's hold-to-reveal card flip.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
