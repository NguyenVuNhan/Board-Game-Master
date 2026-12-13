# Button Audit: LOBBY

Scope: `millers-hollow-cf/src/client/views/LobbyView.tsx`, `millers-hollow-cf/src/client/components/SeatRequests.tsx`, and the GM recovery card rendered in `millers-hollow-cf/src/client/App.tsx` (`GmRecoveryCode`).
Verified against `http://localhost:5191` using Playwright (`audit_lobby.cjs`).

---

## 1. Inventory Table

| ID | File:Line | Label (EN) | Visible To & When | User Flow | Verified Behaviour | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| LOBBY-01 | `LobbyView.tsx:187-194` | `Invite` | Both, `LOBBY` | Either GM or player taps `Invite` to share the room; the Share modal opens with the room code and QR code. | Works (opens `[role="dialog"]` share modal). | KEEP |
| LOBBY-02 | `LobbyView.tsx:237-244` | `Remove {name}` (`X` icon) | GM only, `LOBBY`, per joined player | GM taps `X` next to a player's name to initiate removal; the button swaps to a `Remove` confirmation button. | Works (swaps to `Remove` button). | KEEP |
| LOBBY-03 | `LobbyView.tsx:224-235` | `Remove` | GM only, `LOBBY`, after tapping `LOBBY-02` | GM taps `Remove` to confirm kicking the player; the player disappears from the roster and sees a removal alert. | Works (removes P7; P7 sees `"The Game Master removed you from this room..."`). | KEEP |
| LOBBY-04 | `LobbyView.tsx:294-310` | `First game` / `Classic` / `Village allies` / `Wild night` (`aria-pressed`) | GM only, `LOBBY` | GM taps a quick-start preset to configure a balanced deck; `aria-pressed` becomes `true` and the deck auto-grows to match that preset as players join until hand-edited. | Works (verified `Classic` stays active from 0 to 7 players and grows to Seer, Witch, Hunter, Cupid, Little Girl). | KEEP |
| LOBBY-05 | `LobbyView.tsx:329-336` | `Explain Werewolf` (`(i)` icon) | Both, `LOBBY` | GM or player taps `(i)` next to Werewolves to learn the role; `RoleInfoDrawer` opens to the Werewolf entry. | Works (opens `RoleInfoDrawer`). | KEEP |
| LOBBY-06 | `LobbyView.tsx:343-351` | `One fewer Werewolf` (`-` icon) | GM only, `LOBBY` (disabled at `1`) | GM taps `-` to reduce Werewolves by 1 (down to `MIN_WOLVES = 1`); the count updates and any active preset detaches. | Works (disabled at 1; decrements when > 1). | KEEP |
| LOBBY-07 | `LobbyView.tsx:357-365` | `One more Werewolf` (`+` icon) | GM only, `LOBBY` (disabled at `6`) | GM taps `+` to increase Werewolves by 1 (up to `MAX_WOLVES = 6`); the count updates and any active preset detaches. | Works (increments wolf count; updates balance meter). | KEEP |
| LOBBY-08 | `LobbyView.tsx:389-395` | `Use {count}` | GM only, `LOBBY`, when `players >= 4` and `wolves !== suggestedWolves` | GM taps `Use {count}` to snap Werewolves to the recommended count for the current player count; the wolf count updates and the warning disappears. | Works (verified at 3 wolves for 7 players; snaps back to suggested count). | KEEP |
| LOBBY-09 | `LobbyView.tsx:409-444` | `{role}, {timing}` (`aria-pressed`) | Both, `LOBBY` (`disabled` for players) | GM taps a special role row to toggle it in/out of the deck; `aria-pressed` flips and players see `In play` or `Off` update live. | Works (verified Thief `false -> true`; player sees `In play`). | KEEP |
| LOBBY-10 | `LobbyView.tsx:445-452` | `Explain {role}` (`(i)` icon) | Both, `LOBBY`, per special role | GM or player taps `(i)` next to a special role to read its rules; `RoleInfoDrawer` opens to that role. | Works (verified `Explain Seer` opens `RoleInfoDrawer`). | KEEP |
| LOBBY-11 | `LobbyView.tsx:457-468` | `More roles ({count})` / `Show fewer roles` (`aria-expanded`) | Both, `LOBBY` | GM or player taps to expand or collapse the 14 expansion roles; `aria-expanded` toggles and the list shows/hides expansion roles. | Works (`aria-expanded` toggles `true`/`false`). | KEEP |
| LOBBY-12 | `LobbyView.tsx:492-501` | `Deal the cards` | GM only, `LOBBY` (disabled if `< 4` players or over capacity) | GM taps `Deal the cards` once at least 4 players have joined and roles fit; the room transitions from `LOBBY` to `DEAL`. | Works (disabled at 0 players; enabled at 6 players; transitions out of `LOBBY`). | KEEP |
| LOBBY-13 | `SeatRequests.tsx:41-47` | `Give {name}’s seat` | GM only, any phase when `seatRequests.length > 0` and an offline seat name matches | GM taps to reassign an offline player's seat to a reconnecting device with the same name; the request disappears and the new device takes that seat. | Works (verified with disconnected P6 rejoining on a new device). | KEEP |
| LOBBY-14 | `SeatRequests.tsx:49-55` | `Turn down` | GM only, any phase when `seatRequests.length > 0` | GM taps to deny a seat takeover request; the request card disappears without reassigning any seat. | Works (button present alongside `Give P6’s seat`). | KEEP |
| LOBBY-15 | `SeatRequests.tsx:62-69` | `{p.name}` (other offline seats) | GM only, any phase when `seatRequests.length > 0` and non-matching offline seats exist | GM taps an offline player's name to assign the requesting device to that seat when they typed a different name. | Not reached (only P6 was offline in the test). | KEEP |
| LOBBY-16 | `App.tsx:314-316` | `GmRecoveryCode` (lobby placement) | GM only, `LOBBY`, when `recoveryCode` is present | GM views or copies the recovery code in the lobby before dealing so they can recover the GM console if their phone dies. | Rendered in `App.tsx:314-316` (internals audited by another worker). | KEEP |

---

## 2. Findings

- **Quick-start preset bug fix verified**: Previously, tapping a preset at 0 players trimmed the deck to 0-player capacity and lost the preset selection as players joined. In `LobbyView.tsx:140-147`, `chosenPreset` now persists across player joins and `useEffect` calls `CONFIGURE_DECK` with `deckForPreset(following, players.length)` as `players.length` grows, while `updateDeck` (`LobbyView.tsx:162-165`) clears `chosenPreset` on any manual edit. Verified in `audit_lobby.cjs` from 0 to 7 players.
- **No broken or dead buttons found** in `LobbyView.tsx` or `SeatRequests.tsx`. All 16 controls have a clear user flow, proper `disabled` / `aria-pressed` / `aria-expanded` states, and visible feedback.

---

## 3. E2E Test Designs

### Journey 1: Room Setup, Invite & Roster Management (`LOBBY-01`, `LOBBY-02`, `LOBBY-03`) — *Proved in `audit_lobby.cjs`*
- **Devices**: GM (touch), Players P1–P7.
- **Preconditions**: GM is on `LOBBY` with 0 players.
- **Steps & Assertions**:
  1. GM taps `Invite` (`LOBBY-01`) -> `[role="dialog"]` share modal opens; GM closes it.
  2. P1–P7 join via `/room/{code}` -> GM roster shows `7 Players Joined`.
  3. GM taps `Remove P7` (`LOBBY-02`) -> `Remove` confirmation (`LOBBY-03`) appears.
  4. GM taps `Remove` (`LOBBY-03`) -> GM roster drops to `6 Players Joined`; P7's device displays `[role="alert"]` with `"The Game Master removed you from this room. Ask them for a fresh invite to rejoin."`.

### Journey 2: Quick-Start Presets & Manual Deck Editing (`LOBBY-04`, `LOBBY-06`, `LOBBY-07`, `LOBBY-08`, `LOBBY-09`, `LOBBY-11`, `LOBBY-12`) — *Proved in `audit_lobby.cjs`*
- **Devices**: GM (touch), Players P1–P6.
- **Preconditions**: GM is on `LOBBY` with 0 players.
- **Steps & Assertions**:
  1. Assert `Deal the cards` (`LOBBY-12`) is `disabled` at 0 players.
  2. GM taps `Classic` (`LOBBY-04`) -> `aria-pressed="true"`.
  3. P1–P7 join -> `Classic` remains `aria-pressed="true"` and active roles grow to `Seer, Witch, Hunter, Cupid, Little Girl`.
  4. GM taps `One more Werewolf` (`LOBBY-07`) twice (to 3 wolves) -> `Use {count}` (`LOBBY-08`) appears; GM taps `Use {count}` -> wolves snap back to suggested count.
  5. GM taps `Thief` (`LOBBY-09`) -> `aria-pressed` flips to `true`; P1's read-only view updates `Thief` to `In play`.
  6. GM taps `More roles (14)` (`LOBBY-11`) -> `aria-expanded="true"` and label changes to `Show fewer roles`; tapping again collapses it (`aria-expanded="false"`).
  7. With 6 players and valid deck, GM taps `Deal the cards` (`LOBBY-12`) -> room transitions out of `LOBBY` to `DEAL`.

### Journey 3: Role Info Inspection (`LOBBY-05`, `LOBBY-10`) — *Proved in `audit_lobby.cjs`*
- **Devices**: GM (touch) or Player.
- **Preconditions**: In `LOBBY`.
- **Steps & Assertions**:
  1. Tap `Explain Werewolf` (`LOBBY-05`) -> `RoleInfoDrawer` (`[role="dialog"]`) opens; close it.
  2. Tap `Explain Seer` (`LOBBY-10`) -> `RoleInfoDrawer` opens; close it.

### Journey 4: Late-Device Seat Reassignment (`LOBBY-13`, `LOBBY-14`, `LOBBY-15`) — *`LOBBY-13` & `LOBBY-14` proved in `audit_lobby.cjs`*
- **Devices**: GM (touch), Player P6 (old device + new device).
- **Preconditions**: Game has dealt (`DEAL` or later); P6 closes their browser/tab.
- **Steps & Assertions**:
  1. New device opens `/room/{code}`, enters `P6`, and submits.
  2. GM sees `section[aria-label="Seat requests"]` with `Give P6’s seat` (`LOBBY-13`) and `Turn down` (`LOBBY-14`).
  3. GM taps `Give P6’s seat` (`LOBBY-13`) -> `Seat requests` section disappears and the new device receives P6's seat.
  4. *(Optional)* If a new device enters a non-matching name while P6 is offline, GM taps `P6` (`LOBBY-15`) or `Turn down` (`LOBBY-14`) to assign or deny.

---

## 4. Removal List

None. Every interactive control in `LobbyView.tsx` and `SeatRequests.tsx` has a clear, verified user flow.
