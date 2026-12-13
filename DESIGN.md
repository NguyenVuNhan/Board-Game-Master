---
name: Miller's Hollow
description: Werewolf tabletop companion for phones at a dim table; the card art is the hero, everything else is a calm rounded surface and one violet action.
colors:
  ground: "#121216"
  surface: "#1C1C24"
  raised: "#272731"
  line: "#33333F"
  ink: "#F4F4F5"
  muted: "#A1A1AA"
  accent: "#7C3AED"
  accent-ink: "#B69CFF"
  accent-deep: "#6D28D9"
  danger: "#EF4444"
  danger-ink: "#F87171"
  danger-deep: "#C81E1E"
  good: "#22C55E"
  good-ink: "#4ADE80"
  charm: "#EC4899"
  charm-ink: "#F472B6"
  charm-deep: "#BE185D"
  gold: "#F5B83D"
  gold-ink: "#FACC15"
typography:
  display:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.5
  body:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.33
  numeral:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.025em"
    fontFeature: "tnum"
rounded:
  lg: "8px"
  xl: "12px"
  2xl: "16px"
  3xl: "24px"
  card: "20px"
  full: "9999px"
spacing:
  "1": "4px"
  "1.5": "6px"
  "2": "8px"
  "2.5": "10px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "#FFFFFF"
    typography: "{typography.title}"
    rounded: "{rounded.2xl}"
    padding: "0 20px"
    height: "56px"
  button-primary-compact:
    backgroundColor: "{colors.accent}"
    textColor: "#FFFFFF"
    rounded: "{rounded.xl}"
    padding: "0 16px"
    height: "40px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.2xl}"
    padding: "0 20px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.raised}"
  button-outline-accent:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.2xl}"
    padding: "0 20px"
    height: "48px"
  button-pill:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    padding: "0 12px"
    height: "40px"
  menu:
    backgroundColor: "{colors.raised}"
    rounded: "{rounded.2xl}"
    padding: "6px"
    width: "224px"
  menu-item:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.xl}"
    padding: "0 12px"
    height: "44px"
  menu-item-hover:
    backgroundColor: "{colors.line}"
  input:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.2xl}"
    padding: "0 14px"
    height: "48px"
  chip-accent:
    backgroundColor: "rgba(124, 58, 237, 0.2)"
    textColor: "{colors.accent-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  chip-danger:
    backgroundColor: "rgba(239, 68, 68, 0.2)"
    textColor: "{colors.danger-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  chip-neutral:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  card-surface:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.3xl}"
    padding: "16px"
  player-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.3xl}"
    padding: "12px"
---

# Design System: Miller's Hollow

## Overview

**Creative North Star: "The Lit Phone at a Dark Table"**

A dark party-game app executed to the category standard: Jackbox-scale clarity (big type, one action at a time) with Linear / Arc precision (a tight type scale, quiet surfaces, crisp states). The fixed card art is the only illustration and the hero of every screen it appears on; everything around it is a calm, filled, rounded surface on a violet-tinted near-black, with exactly one violet action asking to be pressed.

Density is phone-first and thumb-sized. Controls are 40px at minimum and the screen's main action is a full-width 56px bar pinned under the thumb. Surfaces separate by fill (ground, surface, raised), not by hairlines; borders appear only as state (selected, targeted, focused). Colour beyond violet is semantic: red means wolves and death, green means village help, pink means charms and lovers, gold means the Captain.

This world replaces the earlier candlelit-woodcut slate-and-amber dashboard; hairline-bordered slate panels and amber-as-default are rejected.

**Key Characteristics:**
- Violet-tinted near-black ground with three fill steps for depth.
- One violet action colour; status hues only where they carry meaning.
- Be Vietnam Pro throughout, extra-bold titles, tabular figures for timers and codes.
- Generous radii (12-24px) and pill chips; card art at 3:4 with soft rounded corners.
- Lucide line icons paired with text labels on actions.

## Colors

A near-monochrome violet-black stage where one saturated violet does the asking and four status hues do the telling.

### Primary
- **Party Violet** (accent): the fill of the primary action, the app mark, the progress bar's completed steps, and selection. Always carries white text.
- **Lilac Ink** (accent-ink): violet for text, icons, outlines, focus rings and the caret on dark; the current progress step.
- **Deep Violet** (accent-deep): pressed / darker violet fill.

### Secondary (status)
- **Wolf Red** (danger, danger-ink, danger-deep): wolf targets, deaths, destructive actions. `danger-deep` is the solid fill under white text; `danger-ink` is text on dark; tinted fills use `danger` at 10-25% opacity.
- **Village Green** (good, good-ink): protection, help, success.
- **Charm Pink** (charm, charm-ink, charm-deep): charmed players, lovers, poison targets.
- **Captain Gold** (gold, gold-ink): the Captain's crown only.

### Neutral
- **Night Ground** (ground): page background, input wells, dead-player cards.
- **Table Surface** (surface): cards, secondary buttons, pill controls, the card back.
- **Raised Felt** (raised): hover on surface, nested panels, the More menu, inactive progress segments, neutral chips.
- **Quiet Line** (line): the rare structural border (inputs at rest, dividers), hover inside the More menu, disabled fills, scrollbar thumb.
- **Bone Ink** (ink): primary text.
- **Ash** (muted): secondary text, hints, inactive labels.

### Named Rules
**The One Voice Rule.** Party Violet is the only action colour. One filled violet button per view; everything else is surface-filled or violet-outlined.

**The Status Means Something Rule.** Red, green, pink and gold appear only when they carry game meaning (wolf, help, charm/love, Captain). Never as decoration or variety. Phase chips follow it too: Night is a violet tint, Dawn (deaths) a red tint, Day stays neutral; outcomes such as Won / Lost are neutral, not green and red.

**The Ink-On-Dark Rule.** Each hue has an `-ink` step for text and icons on dark and a solid/`-deep` step for fills under white text. Never set the base fill hue as small text on the ground.

## Typography

**Display Font:** Be Vietnam Pro (with system-ui, sans-serif)
**Body Font:** Be Vietnam Pro

**Character:** One family, chosen for full Vietnamese diacritic coverage, carrying hierarchy through weight (400 to 800) rather than a second face. Titles go extra-bold and slightly tight; body stays plain.

### Hierarchy
- **Display** (800, 2.25rem, 1.1): the home screen title only.
- **Headline** (800, 1.5rem rising to 1.875rem at sm, 1.25): the role name on the night step card, view titles, the player's card title.
- **Title** (700, 1rem; 15px on player cards): button labels on primary bars, player names, card titles.
- **Body** (400-500, 0.875rem, 1.43): the default for nearly all copy and controls; `text-wrap: pretty` on paragraphs.
- **Label** (600-700, 0.75rem): chips, step counters, meta lines.
- **Numeral** (800, 3rem, tabular, tight): the day timer; tabular figures also on room codes, counts and step indicators.

### Named Rules
**The Weight Not Face Rule.** Hierarchy comes from size and weight in one family. Do not introduce a second display face, and no monospace: room codes, recovery codes and timers are Be Vietnam Pro with tabular figures.

**The Tabular Figures Rule.** Anything that counts, ticks or must be read aloud as characters (timers, room codes, vote counts, steps) uses tabular numerals.

**The Balanced Heading Rule.** h1-h3 use `text-wrap: balance` and -0.015em tracking globally.

**The Sentence Case Rule.** English UI labels, buttons and headings read in sentence case ("Next role", "Copy link", "Start night 1"); role names stay capitalised (Seer, Werewolves, Simple Villager), as do the Captain and other in-game proper nouns. Display casing lives in the English override map (`src/shared/i18n/en.ts`) so lookup keys never change; no `uppercase` transforms on labels.

## Layout

Single-column phone layout first; content constrained to a 64rem container (`max-w-5xl`) with 12px side padding (20px at sm). A sticky 64px header on translucent ground (85% with backdrop blur) holds the brand mark and a pill room code. Dialogs and forms narrow to 24-28rem.

Spacing runs on a 4px base. Inline gaps are 6-8px; card internals 12-16px (20px at sm); stacked sections 16px. Player grids are two columns on phones, three at lg, with a 10px gap. The primary action is a full-width 56px bar at the bottom of the flow; on the GM console during the night it is pinned to the bottom of the viewport. A phase change scrolls the page back to the top so the new phase opens at its head.

## Elevation & Depth

Depth is tonal first: ground, surface, raised are three fill steps, and that is how panels separate. Shadows are reserved for the few things that physically sit above the table: the active step card, the role art, the revealable card, and the primary action's violet glow.

### Shadow Vocabulary
- **Lift** (`box-shadow: 0 12px 32px -8px rgba(0,0,0,0.6)`): the active night step card, role-art thumbnails and the More menu popover.
- **Glow** (`box-shadow: 0 8px 24px -6px rgba(124,58,237,0.55)`): under the primary violet action and the app mark only; removed when disabled.
- **Card** (`box-shadow: 0 24px 48px -12px rgba(0,0,0,0.7)`): the hold-to-reveal role card faces.

### Named Rules
**The Fill Before Line Rule.** Separate surfaces by fill. A border appears only to signal state: selected (accent), targeted (danger / charm), focused (accent-ink), or the input at rest.

**The Glow Is The Button Rule.** The violet glow marks the one thing to press. If it is not the primary action, it does not glow.

## Shapes

Soft, generous, friendly. Controls round at 12px (compact buttons, menu items, art thumbnails on player cards) or 16px (full buttons, inputs, the More menu, art on the step card); cards and the step panel round at 24px; the revealable role card at 20px; chips, pill controls, the room code and progress segments are full pills. Role art is always 3:4 and clipped to its radius. Selection and state use 2px borders that follow the card's radius; keyboard focus is a 2px Lilac Ink outline offset 2px with a 12px radius.

## Components

### Buttons
Big, filled, unmistakable.
- **Shape:** 16px radius for full buttons (12px for compact header actions).
- **Primary:** Party Violet fill, white bold 1rem label, 56px tall for the pinned main action (48px elsewhere), Lucide icon + label, Glow shadow. Hover brightens 10%; press scales to 0.98. Disabled drops to violet at 35% (pinned action) or Quiet Line fill with Ash text, and loses the glow. During an even-pacing hold the pinned night bar stays violet: a 35% violet base with a full Party Violet fill sweeping across it as the seconds run out, and a tabular "Hold ns" label.
- **Secondary:** Table Surface fill, ink label, hover to Raised Felt; no border.
- **Outline accent:** ground fill with a 50% violet border and Lilac Ink label; hover tints violet at 15%. Used beside an input (Join).
- **Pill:** 40px Table Surface pills (12px side padding, 14px medium label, 14px Lucide icon) for the GM's everyday tools (Even pacing, Narrate, Undo); hover to Raised Felt. A toggled pill turns violet-tinted (violet at 20%, Lilac Ink label). A 40px round icon pill opens the More menu.

### More Menu
Secondary and destructive console tools live behind a `MoreHorizontal` pill rather than in the toolbar: Restart (Shuffle), Recovery code (KeyRound) and, during the day, Even pacing (Hourglass). The popover is 224px wide, anchored right under its trigger, Raised Felt with 6px padding, 16px radius and the Lift shadow. Items are 44px rows, 12px radius, 14px medium ink label with a muted 16px Lucide icon, hovering to Quiet Line; the destructive item sets its label and icon in Wolf Red ink.

### Chips
- **Style:** full pill, 12px label in semibold/bold, a 15-25% tint of the status hue with its `-ink` text (Wakes now = violet, Charmed = pink, Dead = red); neutral chips use Raised Felt with Ash or ink text.
- **Phase chip:** Night = violet tint, Dawn = red tint, Day = Raised Felt with ink. Gold never marks a phase.
- **Outcome chip:** Won = Bone Ink fill with ground text; Lost = Raised Felt with Ash.
- **State:** chips are read-only status, never buttons.

### Cards / Containers
- **Corner Style:** 24px.
- **Background:** Table Surface; dead entries drop to Night Ground.
- **Shadow Strategy:** flat, except the active step card (Lift).
- **Border:** 2px transparent at rest so state borders do not shift layout.
- **Internal Padding:** 12px (player card), 16-20px (panels).

### Inputs / Fields
- **Style:** 48px tall, Night Ground well, 1px Quiet Line border, 16px radius, 1rem text, Ash placeholder.
- **Focus:** border shifts to Party Violet; no glow.

### Navigation
A sticky 64px translucent header: a 36px violet app mark (12px radius, Glow), the brand name, and a pill room code in tabular figures. On the GM console a status strip sits under it: the phase chip with alive / wolf counts, then a wrapping row of 40px tool pills with 6px gaps and the More trigger.

### Night Step Card (signature)
The GM's anchor: a 24px-radius surface with a 2px violet border that breathes between 40% and 90% violet over 3.6s (border only, no halo; static under reduced motion). A segmented progress bar (6px pills: violet done, Lilac Ink current, Raised Felt pending) ends in a right-aligned tabular "Step n/m" counter on the same row; below it sit role art (3:4, 16px radius, Lift) and the extra-bold role name with nothing stacked above the name.

### Player Card (signature)
Two-column grid tile: 3:4 role art at 44px, bold 15px name, Lucide status icons (gold crown, pink heart, green shield) and status chips. State is the border: violet = wakes now, red tint + border = wolf target, pink tint + border = poison target; dead = ground fill, grayscale art, struck-through Ash name.

### Hold-To-Reveal Card (signature)
A 3:4 card with 20px faces and the Card shadow, flipping on Y over 480ms `cubic-bezier(0.22, 1, 0.36, 1)` inside an 1100px perspective; under reduced motion the flip shortens to 150ms.

## Do's and Don'ts

### Do:
- **Do** keep exactly one Party Violet filled action per view, with the Glow shadow.
- **Do** separate surfaces by the ground / surface / raised fill steps.
- **Do** use the `-ink` step of a hue for text and icons on dark, and the solid / `-deep` step under white text.
- **Do** pair Lucide line icons with a text label on actions; icon-only controls need an aria-label.
- **Do** use tabular figures for timers, room codes, counts and step indicators.
- **Do** write English labels in sentence case through the English override map; keep role names capitalised.
- **Do** put secondary and destructive GM tools in the More menu, not the toolbar.
- **Do** keep touch targets at 40px or more, and the main action at 56px, full width.
- **Do** show state with a 2px border on a card that already reserves a transparent 2px border.

### Don't:
- **Don't** draw hairline borders around panels to separate them; that was the replaced slate dashboard.
- **Don't** use amber or gold as a general accent; gold belongs to the Captain.
- **Don't** use red, green or pink decoratively; each means a specific game state.
- **Don't** add a second typeface (monospace included) or tighten body copy below 0.75rem.
- **Don't** colour phase or outcome chips gold or green; Day and Won / Lost stay neutral.
- **Don't** put glow or halo shadows on anything but the primary action and the app mark.
- **Don't** add new illustration; the fixed card art is the only imagery.
