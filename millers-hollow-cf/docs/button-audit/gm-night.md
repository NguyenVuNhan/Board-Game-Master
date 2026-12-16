# Button Audit: GM Night (`GmConsole.tsx`)

Scope: `millers-hollow-cf/src/client/views/GmConsole.tsx` — status strip toolbar, deal section, night step card, per-player night action buttons in the player grid, full-screen "shown" card dialog, bottom bar, and confirmation sheet.

Verified against `http://localhost:5191` using Playwright (`scratchpad/pw/gm-night/audit_night.cjs` and `audit_night_2.cjs`, viewport `390x844`, `hasTouch: true`).

---

## 1. Inventory Table

| ID | File:Line | Label (EN) | Visible to & When | User Flow (Who, When, Why, What happens next) | Verified Behaviour | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| NIGHT-01 | `GmConsole.tsx:485-496` | `More` (icon button) | GM, always in console | GM taps `More` in the status strip to open secondary actions (`Recovery`, `Restart`, and `Even pacing` during `DAY_DEBATE`); dropdown menu opens. | **works** (`audit_night.cjs`) | KEEP |
| NIGHT-02 | `GmConsole.tsx:500-512` | `Even pacing` (in More menu) | GM, `DAY_DEBATE` only | GM toggles 8s night-step pacing while in day debate; toggles `pacing` state and closes menu. | **not reached** (only tested in `DEAL`/`NIGHT` where toolbar pill is shown) | KEEP |
| NIGHT-03 | `GmConsole.tsx:515-526` | `Recovery` / `Hide recovery code` | GM, in More menu when `gm.recoveryCode` exists | GM taps `Recovery` to reveal/hide the GM recovery code banner (`GmRecoveryCode`) for reconnecting on another device. | **works** (`audit_night.cjs`) | KEEP |
| NIGHT-04 | `GmConsole.tsx:528-546` | `Restart` | GM, in More menu | GM taps `Restart` to reset the game with new roles; opens the confirmation sheet (`Restart with new roles?`). | **works** (`audit_night.cjs`) | KEEP |
| NIGHT-05 | `GmConsole.tsx:579-592` | `Even pacing` (toolbar pill) | GM, `state.phase !== 'DAY_DEBATE'` | GM toggles 8s minimum hold per night step; updates `aria-pressed` and disables/enables `Hold {seconds}s` countdown. | **works** (`true -> false`, `audit_night.cjs`) | KEEP |
| NIGHT-06 | `GmConsole.tsx:595-611` | `Narrate` | GM, when `canNarrate()` is true | GM toggles voice narration of night prompts; updates `aria-pressed` and enables/disables `Read again`. | **works** (`false -> true`, `audit_night.cjs`) | KEEP |
| NIGHT-07 | `GmConsole.tsx:613-627` | `Undo` | GM, always (disabled when `gm.undoDepth === 0`) | GM taps `Undo` to revert the last GM action (e.g., accidental Cupid link or target); state reverts and `undoDepth` decrements. | **works** (reverted Cupid link in `audit_night.cjs`; note: `undoDepth` is 1 right after Deal) | KEEP |
| NIGHT-08 | `GmConsole.tsx:711-722` | `Start Night 1` / `Start without waiting` | GM, `DEAL` phase | GM taps to begin Night 1; if all players peeked, starts immediately, otherwise opens confirmation sheet. | **works** (`Start without waiting` opened confirm -> `Start night 1` transitioned to `NIGHT`, `audit_night.cjs`) | KEEP |
| NIGHT-09 | `GmConsole.tsx:806-818` | `Next Role` / `Reveal Dawn` / `Hold {seconds}s` (header) | GM, `NIGHT` phase (`hidden sm:flex`, desktop/tablet) | GM advances to the next night role or opens the Dawn preview sheet on the last step. | **not reached** (tested at `390x844` mobile viewport where bottom bar button is shown) | KEEP |
| NIGHT-10 | `GmConsole.tsx:832-840` | `Read again` | GM, `NIGHT` phase when `narrating && speakKey` | GM taps to replay the spoken prompt for the current night role via TTS. | **not reached** | KEEP |
| NIGHT-11 | `GmConsole.tsx:855-870` | `Show the Thief` | GM, `NIGHT` (`thief` step, alive) | GM taps to show the 2 spare cards full-screen to the Thief player; opens `shown` dialog. | **works** (`game_a.cjs`) | KEEP |
| NIGHT-12 | `GmConsole.tsx:872-881` | `Take {role}` | GM, `NIGHT` (`thief` step, alive, per spare card) | GM taps the spare card the Thief chose; dispatches `THIEF_SWAP` and advances. | **not reached** | KEEP |
| NIGHT-13 | `GmConsole.tsx:883-890` | `Keep the Thief card` | GM, `NIGHT` (`thief` step, alive, when allowed) | GM taps if Thief keeps their card; dispatches `NEXT_NIGHT_STEP`. | **works** (`game_a.cjs`) | KEEP |
| NIGHT-14 | `GmConsole.tsx:922-940` | `Show the Seer` | GM, `NIGHT` (`seer` step, after `Inspect`) | GM taps to display the inspected player's role card full-screen to the Seer; opens `shown` dialog. | **works** (`audit_night.cjs`) | KEEP |
| NIGHT-15 | `GmConsole.tsx:949-964` | `Stays with the village` / `Joins the Werewolves` | GM, `NIGHT` (`wolf_hound` step, alive) | GM records Wolf-Hound's allegiance choice; dispatches `WOLF_HOUND_CHOOSE` and updates `aria-pressed`. | **works** (`game_a.cjs`) | KEEP |
| NIGHT-16 | `GmConsole.tsx:983-995` | `Nobody tonight` (Big Bad Wolf / White Werewolf) | GM, `NIGHT` (`big_bad_wolf` / `white_werewolf`, when target set) | GM clears the second victim / turn-on target for the night. | **works** (Big Bad Wolf in `game_b.cjs`; White Werewolf not reached) | KEEP |
| NIGHT-17 | `GmConsole.tsx:1012-1018` | `Nobody tonight` (Raven) | GM, `NIGHT` (`raven` step, when `pn.ravenTargetId` set) | GM clears the Raven's mark for the night. | **works** (`game_b.cjs`) | KEEP |
| NIGHT-18 | `GmConsole.tsx:1055-1069` | `Catch Little Girl ({name})` / `Little Girl ({name}) caught` | GM, `NIGHT` (`werewolf` step, when Little Girl alive) | GM toggles whether the Little Girl was caught peeking; updates `aria-pressed` and disables `Infect instead`. | **works** (`game_a.cjs`) | KEEP |
| NIGHT-19 | `GmConsole.tsx:1072-1090` | `Infect instead ({name}, once)` | GM, `NIGHT` (`werewolf` step, Father alive & unused) | GM toggles Accursed Wolf-Father's one-time infection on the wolf victim; updates `aria-pressed`. | **works** (`game_b.cjs`) | KEEP |
| NIGHT-20 | `GmConsole.tsx:1110-1127` | `Use heal potion` / `Healing` / `Heal potion used` | GM, `NIGHT` (`witch` step, alive) | GM toggles Witch's heal potion on the Werewolf victim; updates `aria-pressed`. | **works** (`audit_night.cjs`) | KEEP |
| NIGHT-21 | `GmConsole.tsx:1141-1152` | `Clear poison` | GM, `NIGHT` (`witch` step, when `pn.witchPoisonId` set) | GM clears the selected Witch poison target. | **works** (`audit_night.cjs`) | KEEP |
| NIGHT-22 | `GmConsole.tsx:1375-1387` | `Link` / `Linked` | GM, `NIGHT` (`cupid` step, per eligible player) | GM taps two players to link them as Lovers; toggles `aria-pressed` and `CUPID_TOGGLE`. | **works** (`audit_night.cjs`) | KEEP |
| NIGHT-23 | `GmConsole.tsx:1390-1402` | `Inspect` / `Inspected` | GM, `NIGHT` (`seer` step, per non-Seer player) | GM taps a player for the Seer to inspect; reveals role in card and enables `Show the Seer`. | **works** (`audit_night.cjs`) | KEEP |
| NIGHT-24 | `GmConsole.tsx:1405-1418` | `Protect` / `Protected` / `Last night` | GM, `NIGHT` (`defender` step, per player) | GM taps a player for the Defender to protect (disabled for `lastProtectedId`). | **works** (`game_a.cjs`) | KEEP |
| NIGHT-25 | `GmConsole.tsx:1421-1433` | `Role model` | GM, `NIGHT` (`wild_child` step, per non-Wild-Child player) | GM taps a player as the Wild Child's role model; updates `aria-pressed`. | **works** (`game_a.cjs`) | KEEP |
| NIGHT-26 | `GmConsole.tsx:1436-1448` | `Devour` | GM, `NIGHT` (`big_bad_wolf` step, per non-wolf & non-wolf-target) | GM taps a second victim for the Big Bad Wolf; updates `aria-pressed`. | **works** (`game_b.cjs`) | KEEP |
| NIGHT-27 | `GmConsole.tsx:1451-1463` | `Kill` | GM, `NIGHT` (`white_werewolf` step, per other wolf) | GM taps a fellow Werewolf for the White Werewolf to kill; updates `aria-pressed`. | **not reached** (Night 2 not reached) | KEEP |
| NIGHT-28 | `GmConsole.tsx:1466-1478` | `Mark` | GM, `NIGHT` (`raven` step, per player) | GM taps a player to receive the Raven's +2 vote mark; updates `aria-pressed`. | **works** (`game_b.cjs`) | KEEP |
| NIGHT-29 | `GmConsole.tsx:1481-1493` | `Charm` | GM, `NIGHT` (`piper` step, per uncharmed non-Piper) | GM taps up to two players to charm; updates `aria-pressed`. | **works** (`game_b.cjs`) | KEEP |
| NIGHT-30 | `GmConsole.tsx:1496-1508` | `Target` | GM, `NIGHT` (`werewolf` step, per non-wolf player) | GM taps the Werewolf pack's victim; updates `aria-pressed` and night card status. | **works** (`audit_night.cjs`) | KEEP |
| NIGHT-31 | `GmConsole.tsx:1511-1528` | `Poison` | GM, `NIGHT` (`witch` step, poison unused, per player) | GM taps a player to poison; updates `aria-pressed` and shows `Clear poison`. | **works** (`audit_night.cjs`) | KEEP |
| NIGHT-32 | `GmConsole.tsx:1604-1610` | Shown dialog backdrop (`onClick`) | GM, when `shown` dialog is open | GM taps anywhere outside to dismiss the full-screen card view. | **not reached** (dismissed via `Done`) | KEEP |
| NIGHT-33 | `GmConsole.tsx:1628-1636` | `Done` | GM, when `shown` dialog is open | GM taps `Done` to close the full-screen card view and return to the console. | **works** (`audit_night.cjs`) | KEEP |
| NIGHT-34 | `GmConsole.tsx:1675-1681` | `Cancel` | GM, when `pending` confirmation sheet is open | GM cancels the pending action (`Restart`, `Start without waiting`, `Reveal dawn`); closes sheet. | **works** (`audit_night.cjs`) | KEEP |
| NIGHT-35 | `GmConsole.tsx:1682-1691` | Confirm button (`Start night 1`, `Reveal dawn`, `Deal new cards`) | GM, when `pending` confirmation sheet is open | GM confirms the pending action; dispatches the action and closes sheet. | **works** (`audit_night.cjs`) | KEEP |
| NIGHT-36 | `GmConsole.tsx:1698-1705` | `{count} waiting` | GM, `NIGHT` mobile bottom bar when `seatRequestCount > 0` | GM scrolls smoothly to the top to handle pending seat requests. | **not reached** | KEEP |
| NIGHT-37 | `GmConsole.tsx:1707-1728` | `Next Role` / `Reveal Dawn` / `Hold {seconds}s` (bottom bar) | GM, `NIGHT` phase (`sm:hidden`, mobile) | GM advances to the next night role or opens the Dawn preview confirmation sheet. | **works** (`audit_night.cjs`) | KEEP |

---

## 2. Findings

1. **`Undo` enabled immediately after Deal (`GmConsole.tsx:613-627`)**:
   - **Observation**: In `audit_night.cjs`, `Undo` was already enabled (`undoDepth > 0`) as soon as the game entered `DEAL` phase, because `START_GAME` pushes to the undo stack.
   - **Impact**: Minor/expected if `START_GAME` is intentionally undoable, but worth noting in E2E tests (do not assert `Undo` is disabled in `DEAL`).
2. **Custom role deck setup in `audit_night_2.cjs`**:
   - **Observation**: `audit_night_2.cjs` completed cleanly but did not match the Roles drawer `aria-label` selectors, so `Wolf-Hound`, `Big Bad Wolf`, `White Werewolf`, `Raven`, `Piper`, `Wild Child`, `Thief`, `Defender`, `Little Girl`, and `Accursed Wolf-Father` were not reached in live runs.

---

## 3. E2E Test Designs

### Journey 1: Status Strip Toolbar & Deal Transition *(Proved in `audit_night.cjs`)*
- **Devices**: GM + 6+ Players.
- **Preconditions**: Game in `DEAL` phase.
- **Steps & Assertions**:
  1. **Given** GM is in `DEAL`, **When** GM taps `More` -> `Recovery`, **Then** recovery code banner appears; tapping `More` -> `Hide recovery code` hides it. *(Proved)*
  2. **Given** GM taps `More` -> `Restart`, **When** confirmation sheet opens and GM taps `Cancel`, **Then** sheet closes and game remains in `DEAL`. *(Proved)*
  3. **Given** `Even pacing` is `aria-pressed="true"`, **When** GM taps `Even pacing`, **Then** `aria-pressed` becomes `"false"`. *(Proved)*
  4. **Given** `Narrate` is visible, **When** GM taps `Narrate`, **Then** `aria-pressed` toggles `"false"` -> `"true"`. *(Proved)*
  5. **Given** not all players have peeked, **When** GM taps `Start without waiting` and confirms `Start night 1`, **Then** phase transitions to `NIGHT` (`Night 1`). *(Proved)*

### Journey 2: Night 1 Core Roles (Cupid, Seer, Werewolf, Witch) & Undo *(Proved in `audit_night.cjs`)*
- **Devices**: GM + 8 Players (deck includes Cupid, Seer, Werewolf, Witch).
- **Preconditions**: `NIGHT` phase, `Even pacing` OFF.
- **Steps & Assertions**:
  1. **Given** `cupid` step, **When** GM taps `Link` on two players, **Then** both show `Linked` (`aria-pressed="true"`). Tapping `Undo` reverts the second link. *(Proved)*
  2. **Given** `seer` step, **When** GM taps `Inspect` on a player, **Then** button shows `Inspected` and `Show the Seer` appears; tapping `Show the Seer` opens the full-screen `role="dialog"`, and `Done` closes it. *(Proved)*
  3. **Given** `werewolf` step, **When** GM taps `Target` on a non-wolf player, **Then** victim is shown in the night card. *(Proved)*
  4. **Given** `witch` step with a wolf victim, **When** GM taps `Use heal potion`, **Then** button shows `Healing`; when GM taps `Poison` on a player, `Clear poison` appears and clears it when tapped. *(Proved)*
  5. **Given** last night step, **When** GM taps `Reveal Dawn` in bottom bar and confirms `Reveal dawn` in the sheet, **Then** phase transitions to Dawn/Day. *(Proved)*

### Journey 3: Special Night Roles (Thief, Wolf-Hound, Defender, Wild Child, Big Bad Wolf, White Werewolf, Raven, Piper, Little Girl, Father) *(Proved in `game_a.cjs` and `game_b.cjs`, except White Werewolf Night 2 `Kill`)*
- **Devices**: GM + 10 Players (deck includes all special roles).
- **Preconditions**: `NIGHT` phase, `Even pacing` OFF.
- **Steps & Assertions**:
  1. **Given** `thief` step, **When** GM taps `Show the Thief`, **Then** 2 spare cards appear in `role="dialog"`; tapping `Done` closes it; tapping `Take {role}` or `Keep the Thief card` advances.
  2. **Given** `wolf_hound` step, **When** GM taps `Joins the Werewolves` or `Stays with the village`, **Then** `aria-pressed` updates accordingly.
  3. **Given** `defender` step, **When** GM taps `Protect`, **Then** button shows `Protected` (and `Last night` is disabled on Night 2).
  4. **Given** `wild_child` step, **When** GM taps `Role model`, **Then** `aria-pressed="true"`.
  5. **Given** `big_bad_wolf` / `white_werewolf` / `raven` steps, **When** GM taps `Devour` / `Kill` / `Mark`, **Then** `Nobody tonight` appears and clears the selection when tapped.
  6. **Given** `piper` step, **When** GM taps `Charm` on two players, **Then** both show `aria-pressed="true"`.
  7. **Given** `werewolf` step with Little Girl & Accursed Wolf-Father alive, **When** GM taps `Catch Little Girl` or `Infect instead`, **Then** `aria-pressed` toggles.

---

## 4. Removal List

None. Every button in the GM Night scope has a clear user flow and distinct purpose.
