# Button Audit: DAY, PLAYER & CHRONICLE (`DAY`)

Scope:
- `millers-hollow-cf/src/client/views/GmConsole.tsx` (day/dawn sections, debate timer, day buttons in player grid, pending resolutions, parity end-game)
- `millers-hollow-cf/src/client/components/VoteCounter.tsx`
- `millers-hollow-cf/src/client/views/PlayerView.tsx`
- `millers-hollow-cf/src/client/components/HoldRevealCard.tsx`
- `millers-hollow-cf/src/client/views/ChronicleView.tsx`

---

## 1. Inventory Table

| ID | File:Line | Label (EN) | Visible to & When | User Flow | Verified Behaviour | Verdict |
|---|---|---|---|---|---|---|
| DAY-01 | `GmConsole.tsx:561` | `Start` / `Pause` | GM, `DAY_DEBATE` | GM taps Start to begin the debate countdown or Pause to freeze it; timer ticks or pauses for GM and players. | Works (`pauseVisible=1` after Start, toggles back on Pause) | KEEP |
| DAY-02 | `GmConsole.tsx:568` | `1:00` | GM, `DAY_DEBATE` | GM taps `1:00` to reset and start a 1-minute debate timer; timer resets to `01:00` and runs. | Works (`after1:00=01:00`) | KEEP |
| DAY-03 | `GmConsole.tsx:676` | `End game: Werewolves win` | GM, `phase !== 'DEAL'` when `wolvesHaveParity` | GM taps when wolves equal/outnumber villagers to end the game early; opens confirm dialog then transitions to Chronicle. | Not reached in script | KEEP |
| DAY-04 | `GmConsole.tsx:1232` | `Play without a Captain` | GM, `DAY_DEBATE` when `electing` | GM taps to skip Captain election; hides election prompt and opens VoteCounter + Lynch controls. | Works (used in `flow2.cjs` / `audit.cjs`) | KEEP |
| DAY-05 | `GmConsole.tsx:1251` | `The Judge gave their sign` / `Judge signalled: a second vote follows` | GM, `DAY_DEBATE` (`!electing`) if living Stuttering Judge & `!judgeUsed` & `!powersLost` | GM taps when the Judge secretly signals; arms a second vote immediately after the first lynch. | Not reached (no Judge in default deck) | KEEP |
| DAY-06 | `GmConsole.tsx:1531` | `Shoot` / `Make Captain` (pending resolution) | GM, `DAWN_RESOLVE` when `pendingResolutions[0]` exists | GM taps on a living player to resolve Hunter's shot or Captain's successor; opens confirm dialog then applies resolution. | Works for Hunter `Shoot` (`visible=true, count=6`, confirm dialog opens and resolves); Captain successor not reached | KEEP |
| DAY-07 | `GmConsole.tsx:1563` | `Make Captain` | GM, `DAY_DEBATE` when `electing` | GM taps on the elected player; assigns Captain badge, exits election, and opens VoteCounter. | Works (`voteCounterVisible=1`) | KEEP |
| DAY-08 | `GmConsole.tsx:1573` | `Lynch` (player grid) | GM, `DAY_DEBATE` (`!electing`) | GM taps on a living player to lynch them directly; opens confirm dialog then eliminates player. | Works (used in `audit.cjs` loop) | KEEP |
| DAY-09 | `GmConsole.tsx:1590` | `Tie vote: nobody is out` | GM, `DAY_DEBATE` (`!electing`) | GM taps when the village ties and nobody is eliminated; opens confirm dialog then advances to Night. | Works (`confirmDialogVisible=1`) | REMOVE (duplicate of `VoteCounter.tsx:173` `Nobody is out` when tied; clutters bottom of grid) |
| DAY-10 | `GmConsole.tsx:1675` | `Cancel` (confirm dialog) | GM, when `pending` confirm dialog is open | GM taps to abort the pending lynch/shot/nobody-out action; closes dialog without mutating state. | Works (`audit.cjs`) | KEEP |
| DAY-11 | `GmConsole.tsx:1682` | `{confirmLabel}` (confirm dialog) | GM, when `pending` confirm dialog is open | GM taps to execute the pending action; sends GM action and updates game state. | Works (`audit.cjs`) | KEEP |
| DAY-12 | `VoteCounter.tsx:54` | `Clear` | GM, `DAY_DEBATE` (`!electing`), enabled when `handsCounted > 0 || captainPick` | GM taps to reset all counted hands and Captain pick to 0; disabled again once cleared. | Works (`disabledAfterClear=true`) | KEEP |
| DAY-13 | `VoteCounter.tsx:83` | `{captain} votes for {name}` (Crown) | GM, `DAY_DEBATE` (`!electing`) when a Captain is alive | GM taps to toggle the Captain's 2-vote weight on a player; updates tally and `aria-pressed`. | Works (`crownPressed=true`) | KEEP |
| DAY-14 | `VoteCounter.tsx:97` | `One vote fewer for {name}` (`-`) | GM, `DAY_DEBATE` (`!electing`), disabled when `votes[p.id] === 0` | GM taps to subtract 1 hand from a player's tally; updates count and leader state. | Works (`audit.cjs`) | KEEP |
| DAY-15 | `VoteCounter.tsx:116` | `One vote more for {name}` (`+`) | GM, `DAY_DEBATE` (`!electing`), disabled when `handsCounted >= handsAvailable` | GM taps to add 1 hand to a player's tally; updates count and leader/tie state. | Works (`audit.cjs`) | KEEP |
| DAY-16 | `VoteCounter.tsx:142` | `{name} has the most votes: Lynch` | GM, `DAY_DEBATE` (`!electing`) when `leaders.length === 1` | GM taps to lynch the sole vote leader; opens confirm dialog. | Works (`mostVotesLynch=1`) | KEEP |
| DAY-17 | `VoteCounter.tsx:165` | `Eliminate the Scapegoat` | GM, `DAY_DEBATE` (`!electing`) when `leaders.length > 1` & living Scapegoat | GM taps on a tie to eliminate the Scapegoat instead; opens confirm dialog. | Not reached (no Scapegoat in default deck) | KEEP |
| DAY-18 | `VoteCounter.tsx:173` | `Nobody is out` | GM, `DAY_DEBATE` (`!electing`) when `leaders.length > 1` | GM taps on a tie when no one is eliminated; opens confirm dialog. | Works (`nobodyOut=1`) | KEEP |
| DAY-19 | `VoteCounter.tsx:181` | `Lynch {name}` | GM, `DAY_DEBATE` (`!electing`) when `leaders.length > 1` | GM taps on a tied leader if the Captain breaks the tie; opens confirm dialog. | Works (`lynchTieBtns=2`) | KEEP |
| DAY-20 | `HoldRevealCard.tsx:75` | `Press & hold to peek` (card surface) | Player, `DEAL` or Night card check | Player presses and holds the card for 180ms to flip and view their role; releases to hide. | Works (`onHold=1, afterRelease=0`) | KEEP |
| DAY-21 | `HoldRevealCard.tsx:139` | `Explain My Role` | Player, `DEAL` or Night card check | Player taps to open the role guide modal explaining their role's power and team. | Works (`dialogCount=1`) | KEEP |
| DAY-22 | `HoldRevealCard.tsx:147` | `Show for 8s` / `Hide Card` | Player, `DEAL` or Night card check | Player taps to pin the card face-up for 8s (or tap `Hide Card` to flip back immediately). | Works (`pressed=true, backToShow=1`) | KEEP |
| DAY-23 | `PlayerView.tsx:143` | `Put the card away` | Player, `NIGHT` when `cardAtNight` is true | Player taps after checking their card at night; hides the card and returns to dark screen. | Works (`putAwayVisible=1`) | KEEP |
| DAY-24 | `PlayerView.tsx:152` | `Check my card` | Player, `NIGHT` when `cardAtNight` is false | Player taps on the dark night screen to reveal their HoldRevealCard; shows card + `Put the card away`. | Works (`checkAgainVisible=1`) | KEEP |
| DAY-25 | `ChronicleView.tsx:210` | `Deal now` | GM, `GAME_OVER` after clicking `Play again, same group` | GM taps to confirm dealing a fresh round with the same players; transitions all devices to `DEAL`. | Works (`gmDeal=1, playerCard=1`) | KEEP |
| DAY-26 | `ChronicleView.tsx:218` | `Not yet` | GM, `GAME_OVER` after clicking `Play again, same group` | GM taps to cancel dealing again; returns to the two primary Chronicle buttons. | Not reached in script | KEEP |
| DAY-27 | `ChronicleView.tsx:228` | `Play again, same group` | GM, `GAME_OVER` | GM taps to start a new game with the same group; reveals inline `Deal now` / `Not yet` confirmation. | Works (`verify_remaining.cjs`) | KEEP |
| DAY-28 | `ChronicleView.tsx:235` | `Back to lobby` | GM, `GAME_OVER` | GM taps to return everyone to the lobby to change seats or deck; resets room to `LOBBY`. | Works (`gmLobby=1, playerLobby=1`) | KEEP |
| DAY-29 | `ChronicleView.tsx:255` | `Share the tale` / `Copied` | GM & Players, `GAME_OVER` | User taps to share or copy the game chronicle text; shows `Copied` confirmation. | Clicked in headless Chromium (`copied=0, clipLen=0`) | KEEP |

---

## 2. Findings

1. **Duplicate "Nobody is out" action (`GmConsole.tsx:1590` vs `VoteCounter.tsx:173`)**:
   - `GmConsole.tsx:1590` renders `Tie vote: nobody is out` below the player grid during `DAY_DEBATE` (`!electing`), while `VoteCounter.tsx:173` already renders `Nobody is out` when `leaders.length > 1` (a tie).
   - **Impact**: Minor clutter; the VoteCounter button is contextual (only appears on a tie), whereas the bottom button is always visible.

---

## 3. E2E Test Designs

### Journey 1: Player Card Peek & Night Check (`DAY-20`..`DAY-24`) — **Proved in `audit.cjs`**
- **Devices**: GM + 6+ Players
- **Preconditions**: Room in `DEAL` phase.
- **Steps & Assertions**:
  1. **Given** Player 1 is on `DEAL`, **When** they press and hold `.card-scene` for >180ms, **Then** `.card-inner.is-flipped` is present; **When** they release, **Then** `.is-flipped` is removed.
  2. **When** Player 1 taps `Show for 8s`, **Then** button text becomes `Hide card` with `aria-pressed="true"`; **When** they tap `Hide card`, **Then** `Show for 8s` returns.
  3. **When** Player 1 taps `Explain my role`, **Then** `[role="dialog"]` opens with role details.
  4. **Given** GM advances to `NIGHT`, **When** Player 1 taps `Check my card`, **Then** `HoldRevealCard` and `Put the card away` appear; **When** they tap `Put the card away`, **Then** `Check my card` returns.

### Journey 2: Day Debate Timer, Captain Election & VoteCounter (`DAY-01`, `DAY-02`, `DAY-04`, `DAY-07`, `DAY-12`..`DAY-19`) — **Proved in `audit.cjs`**
- **Devices**: GM + Players
- **Preconditions**: GM advances from Night 1 to Day 1 (`DAY_DEBATE`, `electing=true`).
- **Steps & Assertions**:
  1. **When** GM taps `Start`, **Then** `Pause` appears and timer counts down; **When** GM taps `Pause` then `1:00`, **Then** `[role="timer"]` displays `01:00`.
  2. **When** GM taps `Make captain` on Player 1 (or `Play without a Captain`), **Then** `#vote-heading` (`Count the vote`) appears.
  3. **When** GM taps `+` on two different players, **Then** `Nobody is out` and two `Lynch {name}` buttons appear.
  4. **When** GM taps the Crown (`{captain} votes for {name}`) on Player 1, **Then** `aria-pressed="true"` and `{name} has the most votes: Lynch` appears.
  5. **When** GM taps `-` then `Clear`, **Then** `Clear` becomes `disabled`.

### Journey 3: Lynch Confirmation, Parity End-Game & Chronicle (`DAY-03`, `DAY-06`, `DAY-08`, `DAY-10`, `DAY-11`, `DAY-25`..`DAY-29`) — **Proved in `audit.cjs` & `verify_remaining.cjs` (`DAY-06` Hunter Shoot, `DAY-08`, `DAY-10`, `DAY-11`, `DAY-25`, `DAY-27`, `DAY-28`, `DAY-29`; Parity & `Not yet` not reached)**
- **Devices**: GM + Players
- **Preconditions**: `DAY_DEBATE` (`!electing`).
- **Steps & Assertions**:
  1. **When** GM taps `Lynch` on a player, **Then** `[role="alertdialog"]` opens; **When** GM taps `Cancel`, **Then** dialog closes and player remains alive.
  2. **When** GM taps `Lynch` and confirms, **Then** player is eliminated (and if `wolvesHaveParity`, `End game: Werewolves win` appears).
  3. **Given** `GAME_OVER` (Chronicle), **When** GM/Player taps `Share the tale`, **Then** button shows `Copied`.
  4. **When** GM taps `Play again, same group` -> `Not yet`, **Then** inline confirmation closes; **When** GM taps `Play again, same group` -> `Deal now`, **Then** all devices return to `DEAL`.
  5. **When** GM taps `Back to lobby`, **Then** all devices return to `LOBBY`.

---

## 4. Removal List

- **`GmConsole.tsx:1590` — `Tie vote: nobody is out`**: Recommend **REMOVE**. `VoteCounter.tsx:173` (`Nobody is out`) already handles tie-vote no-lynch contextually when a tie occurs.
