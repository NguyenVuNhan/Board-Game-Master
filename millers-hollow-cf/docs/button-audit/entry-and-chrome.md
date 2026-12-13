# Button Audit: ENTRY + GLOBAL CHROME (`ENTRY`)

Scope:
- `millers-hollow-cf/src/client/App.tsx`
- `millers-hollow-cf/src/client/views/HomeView.tsx`
- `millers-hollow-cf/src/client/components/JoinRefusal.tsx`
- `millers-hollow-cf/src/client/components/GmRecoveryCode.tsx`
- `millers-hollow-cf/src/client/components/ShareModal.tsx`
- `millers-hollow-cf/src/client/components/RoleInfoDrawer.tsx`

Verified against `http://localhost:5191` using Playwright (`scratchpad/pw/entry/audit.cjs`, viewport `390x844`).

---

## 1. Inventory Table

| ID | File:Line | Label (EN) | Visible to & When | User Flow | Verified Behaviour | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| ENTRY-01 | `App.tsx:192` | `{roomCode}` (Copy invite link for room `{roomCode}`) | Both; in header whenever `roomCode` is set | GM or player taps the room code pill in the header to copy the invite URL and see a confirmation toast. | **Works** (`audit.cjs`: clicked `MH-S9EF`, toast `"Copied invite link (MH-S9EF)"`). | KEEP |
| ENTRY-02 | `App.tsx:205` | `VI` / `EN` | Both; always in header | Any user taps the language pill to switch UI copy between English and Vietnamese. | **Works** (`audit.cjs`: toggled `VI` -> `EN`). | KEEP |
| ENTRY-03 | `App.tsx:214` | `Ambience` / `Ambience On` (`aria-pressed`) | Both; always in header | Any user taps to toggle ambient night audio on/off and see a toast. | **Works** (`audit.cjs`: `aria-pressed` `false` -> `true`, toast `"Night ambience active"`). | KEEP |
| ENTRY-04 | `App.tsx:226` | `Roles` | Both; always in header | Any user taps to open the Role Grimoire drawer to read role abilities and wake order. | **Works** (`audit.cjs`: opened `RoleInfoDrawer`). | KEEP |
| ENTRY-05 | `App.tsx:268` | `Back to start` | Both; connecting screen when `status === 'error'` and `!state` | User whose connection to a room fails taps to abort retrying and return to `HomeView`. | **Not reached** (dev server was healthy). | KEEP |
| ENTRY-06 | `App.tsx:362` | `Dismiss` (`X`) | Both; whenever a toast is visible | User taps `X` on a toast notification to dismiss it immediately. | **Works** (`audit.cjs`: dismissed `"Night ambience active"` toast). | KEEP |
| ENTRY-07 | `HomeView.tsx:117` | `Join the game` (submit) | Player; `HomeView` invited mode (`/room/:code`, `!recovering`) | Invited player enters their name and submits to join the room. | **Works** (`audit.cjs`: joined `MH-S9EF` via `/room/MH-S9EF`). | KEEP |
| ENTRY-08 | `HomeView.tsx:147` | `Take over` (submit) | GM; `HomeView` invited mode when `recovering === true` | GM on a new device enters the 8-char recovery code and submits to reclaim the host seat. | **Not reached** (form opened, submit not executed). | KEEP |
| ENTRY-09 | `HomeView.tsx:154` | `Back` | GM/Player; `HomeView` invited mode when `recovering === true` | User who opened GM recovery by mistake taps to return to the player join form. | **Works** (`audit.cjs`: returned from recovery form to join form). | KEEP |
| ENTRY-10 | `HomeView.tsx:168` | `I'm the Game Master of this room` | GM; `HomeView` invited mode when `!recovering` | GM opening an invite link on a new phone taps to reveal the recovery code form. | **Works** (`audit.cjs`: revealed `"Take back the Game Master seat"`). | KEEP |
| ENTRY-11 | `HomeView.tsx:183` | `Host a new game` | GM; `HomeView` plain mode (`/`) | Host enters their name (optional/auto) and taps to create a new room and enter its Lobby. | **Works** (`audit.cjs`: created `MH-S9EF` and navigated to `/room/MH-S9EF`). | KEEP |
| ENTRY-12 | `HomeView.tsx:214` | `Join` (submit) | Player; `HomeView` plain mode (`/`) | Player enters name + room code and submits to join an existing room. | **Works** (`audit.cjs`: joined `MH-S9EF` from `/`). | KEEP |
| ENTRY-13 | `HomeView.tsx:249` | `Clear` | Both; `HomeView` plain mode when `games.length > 0` | User taps to clear their locally stored past games list. | **Not reached** (no completed games in fresh browser context). | KEEP |
| ENTRY-14 | `JoinRefusal.tsx:45` | `Cancel` | Player; `JoinRefusal` when `code === 'SEAT_REQUESTED'` and `!recoveryOpen` | Latecomer waiting for a seat taps to leave the room and return to `HomeView`. | **Works** (`audit.cjs`: returned to `HomeView`). | KEEP |
| ENTRY-15 | `JoinRefusal.tsx:57` | `I'm the Game Master on a new device` | GM; `JoinRefusal` when `code === 'SEAT_REQUESTED'` and `!recoveryOpen` | GM on a new phone who hit `SEAT_REQUESTED` taps to open the recovery code form. | **Works** (`audit.cjs`: opened recovery form). | KEEP |
| ENTRY-16 | `JoinRefusal.tsx:91` | `Take over` (submit) | GM; `JoinRefusal` when `code === 'SEAT_REQUESTED'` and `recoveryOpen` | GM submits the 8-char recovery code to take over the host seat. | **Not reached** (form opened, submit not executed). | KEEP |
| ENTRY-17 | `JoinRefusal.tsx:104` | `Back to waiting` | GM/Player; `JoinRefusal` when `code === 'SEAT_REQUESTED'` and `recoveryOpen` | User taps to return from the recovery form to the waiting-for-seat screen. | **Works** (`audit.cjs`: returned to waiting screen). | KEEP |
| ENTRY-18 | `JoinRefusal.tsx:140` | `Back to start` | Both; `JoinRefusal` for `KICKED`, `SEAT_DENIED`, `HOST_MOVED`, `NO_ROOM`, `RECOVERY_FAILED`, `ROOM_TAKEN`, etc. | Refused user taps to clear the failed session and return to `HomeView`. | **Works** (`audit.cjs`: tested on `NO_ROOM` `MH-0000`, returned to `HomeView`). | KEEP |
| ENTRY-19 | `GmRecoveryCode.tsx:26` | `{code}` (`Recovery code {code}. Tap to hide.`) | GM; Lobby (or console Recovery) when `shown === true` | GM taps the revealed recovery code to hide it early from nearby players. | **Works** (`audit.cjs`: tapped revealed code `T2XA922T`, hid it). | KEEP |
| ENTRY-20 | `GmRecoveryCode.tsx:35` | `Show recovery code` | GM; Lobby (or console Recovery) when `shown === false` | GM taps to reveal the 8-char recovery code for 10 seconds. | **Works** (`audit.cjs`: revealed 8-char code). | KEEP |
| ENTRY-21 | `ShareModal.tsx:23` | Backdrop click | Both; when `ShareModal` is open | User taps outside the modal card to close the invite modal. | **Not reached** (closed via `X` button). | KEEP |
| ENTRY-22 | `ShareModal.tsx:41` | `Close invite` (`X`) | Both; when `ShareModal` is open | User taps `X` to close the invite QR modal. | **Works** (`audit.cjs`: closed `ShareModal`). | KEEP |
| ENTRY-23 | `ShareModal.tsx:72` | `Copy Link` | Both; when `ShareModal` is open | User taps to copy the room invite URL to clipboard and see a toast. | **Works** (`audit.cjs`: clicked `Copy Link` in `ShareModal`). | KEEP |
| ENTRY-24 | `RoleInfoDrawer.tsx:35` | Backdrop click | Both; when `RoleInfoDrawer` is open | User taps outside the drawer to close the Role Grimoire. | **Not reached** (closed via `X` button). | KEEP |
| ENTRY-25 | `RoleInfoDrawer.tsx:53` | `Close role guide` (`X`) | Both; when `RoleInfoDrawer` is open | User taps `X` to close the Role Grimoire drawer. | **Works** (`audit.cjs`: closed `RoleInfoDrawer`). | KEEP |
| ENTRY-26 | `RoleInfoDrawer.tsx:64` | `Selected Role` (tab) | Both; when `RoleInfoDrawer` is open | User taps to view details for the currently selected role. | **Works** (`audit.cjs`: verified `aria-selected="true"` after selecting a role). | KEEP |
| ENTRY-27 | `RoleInfoDrawer.tsx:75` | `All roles ({count})` (tab) | Both; when `RoleInfoDrawer` is open | User taps to browse all roles in the game. | **Works** (`audit.cjs`: switched to `All roles` tab). | KEEP |
| ENTRY-28 | `RoleInfoDrawer.tsx:125` | Role card button (`{roleName}`) | Both; `RoleInfoDrawer` when `tab === 'ALL'` | User taps any role in the list to inspect its ability, win condition, and tip. | **Works** (`audit.cjs`: clicked role card, switched to `Selected Role` tab). | KEEP |

---

## 2. Findings

No broken or dead buttons were found in the ENTRY + GLOBAL CHROME scope. Every tested control has a clear user flow and behaved as expected in `audit.cjs`.

Controls not reached during the automated run (recommended for targeted coverage in CI):
- `ENTRY-05` (`App.tsx:268` `Back to start` on connection error): requires simulating a WebSocket/network failure before initial state arrives.
- `ENTRY-08` / `ENTRY-16` (`Take over` submit): requires submitting a valid/invalid 8-char recovery code from a second device and asserting host transfer.
- `ENTRY-13` (`HomeView.tsx:249` `Clear` past games): requires completing a game (or seeding `localStorage`) so `PastGames` renders.

---

## 3. E2E Test Designs

### Journey 1: Global Chrome (Language, Ambience, Toast, Role Grimoire) — *Proved by `audit.cjs`*
- **Devices**: 1 device (any user on `/`).
- **Preconditions**: App loaded at `http://localhost:5191`.
- **Steps**:
  1. **Given** the user is on `/` in English, **When** they tap `VI` in the header, **Then** the header button switches to `EN` and UI copy updates to Vietnamese; tapping `EN` restores English.
  2. **Given** ambience is off (`aria-pressed="false"`), **When** the user taps `Ambience`, **Then** `aria-pressed` becomes `"true"` and a toast `"Night ambience active"` appears; tapping `Dismiss` (`X`) removes the toast.
  3. **Given** the Role Grimoire is closed, **When** the user taps `Roles`, switches to `All roles`, taps a role card, and taps `Close role guide`, **Then** the drawer opens, `Selected Role` becomes `aria-selected="true"`, and the drawer closes.

### Journey 2: Host Room, Copy Invite, Share Modal, and GM Recovery Code — *Proved by `audit.cjs` (except backdrop click)*
- **Devices**: GM device.
- **Preconditions**: GM on `/`.
- **Steps**:
  1. **Given** GM enters `"Nhan"` in `#display-name`, **When** they tap `Host a new game`, **Then** the URL changes to `/room/MH-XXXX` and the Lobby renders.
  2. **Given** GM is in the Lobby, **When** they tap the header room code pill, **Then** a `"Copied invite link (MH-XXXX)"` toast appears.
  3. **Given** GM opens `ShareModal` via `Invite`, **When** they tap `Copy Link` and then `Close invite`, **Then** the invite link is copied and the modal closes.
  4. **Given** GM sees `Show recovery code`, **When** they tap it, **Then** an 8-character code is shown; tapping the code hides it again and restores `Show recovery code`.

### Journey 3: Player Join (by Code & by Invite Link) and Invited GM Recovery Toggle — *Proved by `audit.cjs`*
- **Devices**: GM device (in Lobby) + Player 1 + Player 2.
- **Preconditions**: GM has hosted room `MH-XXXX`.
- **Steps**:
  1. **Given** Player 1 is on `/`, **When** they enter `"Linh"`, enter `MH-XXXX`, and tap `Join`, **Then** Player 1 navigates to `/room/MH-XXXX` and appears in GM's Lobby player list.
  2. **Given** Player 2 opens `/room/MH-XXXX`, **When** they enter their name and tap `Join the game`, **Then** Player 2 enters the Lobby.
  3. **Given** a device opens `/room/MH-XXXX`, **When** it taps `I'm the Game Master of this room` and then `Back`, **Then** the recovery form appears and then returns to the player join form.

### Journey 4: Join Refusal (`SEAT_REQUESTED` & `NO_ROOM`) — *Proved by `audit.cjs`*
- **Devices**: GM device (game dealt) + Latecomer device + Bad-code device.
- **Preconditions**: GM has dealt cards with 6+ players.
- **Steps**:
  1. **Given** Latecomer opens `/room/MH-XXXX`, enters `"Latecomer"`, and submits, **When** the room is already in play, **Then** `JoinRefusal` shows `"Waiting for your seat"`.
  2. **Given** Latecomer is on `"Waiting for your seat"`, **When** they tap `I'm the Game Master on a new device`, then `Back to waiting`, then `Cancel`, **Then** the recovery form toggles and `Cancel` returns to `/`.
  3. **Given** a device opens `/room/MH-0000` and submits a name, **When** the room does not exist, **Then** `JoinRefusal` shows `"No game called MH-0000"`, and tapping `Back to start` returns to `/`.

---

## 4. Removal List

None. All 28 controls in ENTRY + GLOBAL CHROME have a distinct, reachable user flow.
