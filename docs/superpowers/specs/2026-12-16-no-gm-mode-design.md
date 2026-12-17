# No Game Master mode: design

Date: 2026-12-16
App: `millers-hollow-cf/`

## Intent

Today one person in the group runs the game as Game Master (GM). Their phone holds every secret, reads the night script, records every night choice, counts votes and resolves deaths. That person never gets to play.

This mode lets the GM join in: they get dealt a card like everyone else. The app runs the game itself. The host's phone lies in the middle of the table and reads the night aloud. Every player, the host included, makes their night choices and day votes on their own phone.

## Goals

- When creating a room, the host chooses between **Game Master** (today's mode, unchanged) and **No Game Master** (new).
- In No Game Master mode, every seated person, the host included, is dealt a card and plays.
- The host's phone is both the **table voice** (public screen and narration) and the **host's own secret card**. There is no spare device.
- Night: the table voice calls one role at a time, in today's script order. The called players act on their own phones.
- Day: the table voice announces deaths, runs the debate timer and announces vote results. Everyone votes on their own phone.
- All existing roles and table rules keep working, resolved by the same rules engine.

## Non-goals

- Changing Game Master mode. Its screens, flow and undo stay as they are.
- A setup that needs a dedicated table device (tablet, TV, spare phone).
- Remote play. Everyone is still around one physical table.
- New roles or new table rules beyond what this mode needs.

## Anti-goal (the user's words: "someone's role leaking")

A role leak in this mode is a failure even if everything else works. A leak means anyone learning anything about another player's role, or about a night choice, that the physical card game wouldn't tell them. That covers:

- what any screen shows, especially the host's phone while it lies in the middle;
- **timing**: how long a step lasts, and whether the voice moves on quickly because a role is dead or absent;
- **behaviour**: who picks up their phone and when, and taps or vibration that others can hear;
- **error messages**, e.g. "that's not the Little Girl";
- what the server sends to each device. Today's rule holds: a device only ever receives its own secrets.

## Decided by the user

1. **Two modes, chosen at room creation.** Game Master mode stays as it is.
2. **The host's phone does both jobs**: table voice and the host's own card. There is no spare phone.
3. **Night:** one phone in the middle reads aloud. Roles are called one at a time, as a GM would. The called players tap their choice on their own phones.
4. **Day:** everyone votes on their own phone, and the middle phone announces.
5. **Little Girl:** she may peek while the wolves are awake, as at a real table. The **wolves** spot her and report it in the app.

## How it works

### Room creation and lobby

- The Home screen's "host" action offers the mode choice. The room stores it (e.g. `mode: 'GM' | 'NO_GM'`). It can't be changed after the deal. *My call: it can still be changed in the lobby.*
- In NO_GM mode the host is a normal seat: `alive: true`, dealt a role, counted in balance and in the deck size. Today's engine excludes the host from roles, deals and votes in many places (`!p.isHost`). In this mode those checks must treat the host as a player. The builder should audit every `isHost` use.
- The host keeps only table chores: deck and table rules in the lobby (visible to all, as today), start the game, pause and resume the timer and narration, approve seat requests from replacement devices, and kick a disconnected player. None of these reveal or change secrets. The host recovery code still works.
- **No undo** in this mode. Undo would let the host's phone rewrite shared history, and each undo step would show what changed. Instead, players can change their own pick until the step locks (see below).

### The host's phone: two faces

- **Table face** (default): public information only. It shows the current call ("Werewolves, open your eyes…"), a step progress indicator that is the same for every step, the debate timer, the vote count ("6 of 8 voted"), and dawn and vote announcements. It never shows a role, a night target or who has acted.
- **My card face**: the host's private card and night actions. It uses the same hold-to-reveal and per-step action screen every other player has (below). It returns to the table face by itself when the night step ends, after a short idle time outside night steps (*my call: ~5 s*), and whenever the tab is hidden. At night the host does their own blind tap or action on the middle phone, like everyone else does on theirs. Everyone else's eyes are closed, so the screen being open on the table is the same risk as any player's phone.
- The two faces come from separate projections. The table face is driven by a public-only projection: the same data any player could see. The host's card face is the normal player projection for the host's seat. The host's socket must never receive the GM projection (`gmState`) in this mode.
- Narration and ambience play from the host's phone only (existing `narrator.ts`, `ambience.ts`).

### Night: one role at a time

- The night queue and script order are unchanged (`nightQueue`, bluff calls for dead or absent roles included).
- **Eyes closed (user's decision).** Players keep their eyes closed with their phone in hand, as at a real table. When a role is called, only those players open their eyes and use their phones. The wolves look up and around while they are awake, so they can catch a peeking Little Girl.
- **Decoy tap.** At every step, every phone gives a soft buzz (*my call: vibration where supported, otherwise nothing audible*). Players who aren't called do a blind tap anywhere on the screen, so everyone's hands move on every step. The phones of players who aren't called stay dark: a black screen with the whole screen as a tap target, nothing lit. Called players see their action picker, dimmed to the dim-light design.
- **Fast steps (user's decision).** A step ends as soon as every called player has locked a choice (or chosen "no action" where the role allows it), plus a short random extra (*my call: 2–6 s*) so the voice doesn't jump the moment a tap lands. A call for a dead or absent role (a bluff call) waits a believable random time instead (*my call: drawn from roughly the same range a live role usually takes, e.g. 8–20 s*). The user accepts the small leak a very slow or very fast player could give, the same leak a real GM has.
- **Stalls.** If a called player hasn't locked anything after a maximum time (*my call: ~90 s*), the step ends with no action for that role, as if they had passed. There is no repeated call, because a repeat would announce that the role is alive. A wolf pack that hasn't agreed by then kills nobody that night.
- **Multi-player steps (wolves, sisters, brothers):** each wolf's picks show live to the other wolves. The pack's choice counts once all living pack members agree. Disagreement keeps the step open.
- **Private results** go to the acting player's phone only: the Seer's reveal (following the `seerSees` rule), the Witch's view of the victim (following `witchSeesVictim`), Thief spare cards, etc.
- Every existing night action maps to a player-sent action limited to the player whose role is currently called. Examples: `SEER_INSPECT`, `WOLF_TARGET`, `WITCH_*`, `DEFENDER_PROTECT`, `CUPID_TOGGLE`, `THIEF_SWAP`, `WILD_CHILD_MODEL`, `WOLF_HOUND_CHOOSE`, `FATHER_TOGGLE_INFECT`, `BIG_BAD_TARGET`, `WHITE_WOLF_TARGET`, `RAVEN_MARK`, `PIPER_TOGGLE`, `HUNTER_AIM`. The server checks the sender's seat, role, alive or power state and the current step before passing the action to the engine. `NEXT_NIGHT_STEP` is triggered by the server, not by a person.
- **Lovers and charmed** steps are "open your eyes and see each other". The partner and charmed list already appear on those players' phones, and everyone taps to continue.

### Little Girl

- While the wolves are awake, the wolves' phones offer **"We caught someone peeking"** next to the victim picker. The wolves pick who it was, and all living pack members must agree, as with the victim.
- *My call:* the catch isn't a separate choice. The wolf step has one pick, a victim, with an optional "caught peeking" flag on it. Agreement means every living pack member has picked the same victim and set the same flag.
- **If they name the real Little Girl:** today's caught rules apply (`littleGirlCaught`). She becomes the victim, the Witch can't heal her unless `witchCanHealCaughtLittleGirl` allows it, the Defender's shield doesn't cover her, and the dawn shows the "caught peeking" cause where causes are shown.
- **If they name someone else:** that person becomes the wolves' victim for the night, as an ordinary kill. The app **never** says the guess was wrong. *My guess; the user didn't object.*
- `littleGirlPeeksFromNight2` hides the button on night 1. If the Little Girl isn't in the deck, the button still shows, so its absence doesn't leak the deck. *My call.*

### Dawn and day

- The server resolves the night with today's engine. The table voice announces who died and, per `revealOnDeath`, their card. It also announces the Raven mark, etc. It shows **player-facing** dawn text only (`dawnMsgs` without causes), never GM wording.
- **Death chains:** pending resolutions (`HUNTER_SHOT`, `CAPTAIN_SUCCESSION`, `SCAPEGOAT_VOTERS`) send a picker to **that player's** phone ("Choose who you take with you", "Pass the Captain's badge"). The table voice waits for them and then announces. Hold-fire and destroy-badge options follow today's table rules. Last words are announced by the table voice.
- **Debate timer:** started and read by the table voice. The host can pause it.
- **Captain election and votes:** each eligible living player picks on their own phone, and can change their pick until everyone eligible has voted or the host closes the vote. The table counts with today's vote logic (`votes.ts`: captain weight, Raven mark, Scapegoat, tie rule, revote, no-lynch, Scapegoat voter list). The table face shows only how many have voted until the count. *My call: individual votes are shown after the result, as raised hands would be at a real table.*
- **Stuttering Judge:** a private "call a second vote" button on the Judge's phone during the day. It is available to everyone else too, as a decoy that does nothing, so pressing it isn't a tell.
- **Wolf self-destruct** (`wolfSelfDestruct`): a private button on wolves' phones by day, with a decoy for everyone else. *My call.*
- **Wolves at parity:** the server applies `wolvesAutoWinAtParity` automatically. Without the auto rule, today's GM "declare wolf win" becomes a server check at dawn and after each vote. *My call.*
- **Game over:** the table voice announces the winners and the Chronicle opens on every phone, as today.

### Threat model

*My call:* the mode protects an honest table from accidental leaks: glances, timing, sounds, screens and network payloads. It doesn't try to stop a determined cheater using devtools. One exception, because it's cheap: in this mode a seat takeover (a replacement device) is only allowed for a seat whose device is disconnected, so the host can't attach a second device to someone else's live seat.

## Constraints

- Stack stays as is: React + Tailwind, Cloudflare Workers + Durable Objects (partyserver), free plan. Durable Object alarms drive step timing.
- EN and VI copy for everything new goes through the i18n layer. The glossary is in `docs/i18n-glossary.md`.
- Design follows `PRODUCT.md` and `DESIGN.md`: dim-light, one-thumb, art-world UI. The table face must not light up the room.
- Game Master mode must not change. Existing unit and e2e tests keep passing.
- New projection tests prove that in NO_GM mode no socket, the host's included, receives any role or night choice other than its own, at any phase.

## Left to the builder

- How the mode is stored and passed through `RoomState` and `ProjectedRoomState`. Whether player night actions reuse `GmAction` types behind a seat and role check, or become a new message type.
- What exactly the decoy step and decoy buttons look like, provided they can't be told apart from real ones at a glance or by ear.
- Fine-tuning the step timings marked as my calls above.
- How the host's phone switches between table face and card face.
- How reconnects and seat takeovers behave mid-step.
