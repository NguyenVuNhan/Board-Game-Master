# Vietnamese Ma Sói House Rules & Table-Rule Settings Research

Research into the house rules (*luật riêng*, *luật nhà*, *luật nâng cao*) commonly played by Vietnamese **Ma Sói** groups, mapped against the current **Miller's Hollow** app implementation (`src/shared/roles.ts`, `src/shared/engine.ts`, `src/shared/projection.ts`, `src/client/views/GmConsole.tsx`, `src/client/components/VoteCounter.tsx`).

**Scope:** Classic / expansion *The Werewolves of Miller's Hollow* (23 roles currently in the app). *Ma Sói Một Đêm* (*One Night Ultimate Werewolf*) is out of scope. Vietnamese terminology follows [`docs/i18n-glossary.md`](./i18n-glossary.md).

**Already in progress (baseline):**
- **Thợ Săn có thể không bắn** (*Hunter may hold fire*) — already being added as the first table rule. Note that Vietnamese rule guides explicitly treat the Hunter's shot as optional rather than mandatory ([ai-hay.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGcnsK97-4-twMxYzZpf0OcFBD8gWPQvdpf7TqpEOKz-ASwH_RvI_tOAGBf2aMQzTjitTFhtwWgZwEDv-HCV94_94kLG939kEY2Musbvpd7i0qB7gEra-UCqu7tlVPiaTQbngn3Opf6RzqrI67vBoTomREcMWB0Tjh7BKbVkIToXzURJbSMQ7gQ)). Other Hunter variants (poisoned, night death, pre-aim) are covered below in **#7** and **#20**.

**Existing codebase mismatch spotted during audit:**
- `src/shared/projection.ts:135-136` keeps dead players' cards **face down** until `GAME_OVER` (and `src/client/views/GmConsole.tsx:1143` tells the GM to keep cards hidden), **but** `src/client/views/GmConsole.tsx:348,351,1204` confirmation dialogs still tell the GM `"{name}'s card is revealed to everyone."` Adding **Rule #2 (Reveal dead players' cards)** naturally resolves this copy discrepancy.

---

## Ranked Summary Table

Ranked by **how commonly Vietnamese tables expect or debate the rule** combined with **how cheap it is to add**.

| Rank | Vietnamese Name | Suggested Setting (EN / VI) | Prevalence in VN | Engine Impact |
|---:|---|---|---|---|
| 1 | Tiên Tri soi phe vs. soi chức năng | Seer vision: Team vs. Exact card / Tiên Tri soi: Phe hay Vai cụ thể | **Near-universal** (VN expects Team) | `small` |
| 2 | Lật bài vs. Ẩn bài khi chết | Reveal dead players' cards / Lật bài người chết | **Near-universal** (toggle needed) | `small` |
| 3 | Phù Thủy tự cứu | Witch self-heal / Phù Thủy tự cứu | **Very common** | `small` |
| 4 | Phù Thủy dùng cả 2 bình 1 đêm | Witch may use both potions in one night / Phù Thủy dùng 2 bình cùng đêm | **Very common** | `small` |
| 5 | Ma Sói thắng khi bằng số dân vs. giết hết | Werewolf win at parity / Ma Sói thắng khi bằng số dân | **Very common** | `small` |
| 6 | Phù Thủy hết bình cứu có biết ai bị cắn | Witch sees victim after heal used / Phù Thủy hết Bình Cứu vẫn thấy nạn nhân | **Common** | `small` |
| 7 | Thợ Săn bị Phù Thủy độc / chết đêm không bắn | Hunter shot restrictions / Điều kiện bắn của Thợ Săn | **Common** | `small` |
| 8 | Cupid tự ghép chính mình | Cupid may link self / Thần Tình Yêu được tự ghép mình | **Common** | `small` |
| 9 | Hòa phiếu & Bỏ phiếu trắng / Không treo ai | Tied vote & skipping the vote / Xử lý hòa phiếu & Bỏ phiếu trắng | **Very common** | `small` |
| 10 | Trưởng Làng: 2 phiếu vs. 1,5 phiếu & Xé huy hiệu | Captain vote weight & destroy badge / Phiếu Trưởng Làng & Xé huy hiệu | **Common** | `small`–`medium` |
| 11 | Già Làng chết làm mất chức năng | Elder power-loss trigger / Điều kiện mất chức năng khi Già Làng chết | **Common** (when Elder used) | `small` |
| 12 | Kẻ Trộm bắt buộc lấy Sói nếu có ≥1 lá Sói | Thief must take any spare Wolf / Kẻ Trộm bắt buộc lấy Ma Sói | **Common** (when Thief used) | `small` |
| 13 | Sói Cha Bị Nguyền: mất hay giữ chức năng cũ | Infected player keeps power / Người bị nguyền giữ chức năng | **Common** (when Wolf-Father used) | `small` |
| 14 | Ma Sói bỏ lượt cắn, tự cắn & Đêm 1 không giết | Wolf skip kill, self-bite & Night 1 truce / Ma Sói không cắn & tự cắn | **Moderate** | `small` |
| 15 | Thằng Ngốc: Bầu lại ngay hay kết thúc ngày | Revote after Village Idiot spared / Bầu lại khi treo nhầm Thằng Ngốc | **Moderate** (when Idiot used) | `small` |
| 16 | Cô Bé nhìn lén từ Đêm 2 & không thể cứu | Little Girl Night-2 peek & unhealable / Cô Bé nhìn lén từ Đêm 2 | **Moderate** (when Little Girl used) | `small` |
| 17 | Cặp Đôi biết vai của nhau & Cupid thắng cùng | Lovers see roles & Cupid wins with mixed Lovers / Cặp Đôi biết vai & Cupid thắng cùng | **Moderate** | `small`–`medium` |
| 18 | Bảo Vệ tự bảo vệ & bảo vệ 2 đêm liên tiếp | Defender self-protect & repeat target / Quy tắc Bảo Vệ | **Low** (overrides standard) | `small` |
| 19 | Trùng cứu / Đồng cứu (Bảo Vệ + Phù Thủy) | Double-save kills victim ("overdose") / Bảo Vệ & Phù Thủy cứu trùng sẽ chết | **Low–Moderate** (voice clubs) | `small` |
| 20 | Thợ Săn ghim mục tiêu ban đêm | Hunter pre-aims target at night / Thợ Săn ghim mục tiêu | **Low–Moderate** | `medium` |
| 21 | Sói tự nổ / Tự bạo ban ngày | Werewolf daytime self-destruct / Ma Sói tự nổ ban ngày | **Moderate** (voice/competitive clubs) | `medium` |
| 22 | Vật Tế Thần chọn người bỏ phiếu ngày mai | Scapegoat chooses next day's voters / Vật Tế Thần chỉ định người bỏ phiếu | **Low–Moderate** (official *New Moon* gap) | `medium` |
| 23 | Di ngôn / Trăn trối khi chết | Last words prompt / Lời trăn trối | **Common** (social/GM prompt) | `small` |

---

## Detailed Candidate Rules (Ranked)

### 1. Tiên Tri soi phe hay soi chức năng (Seer Vision: Team vs. Exact Card)
- **Vietnamese name:** *Tiên Tri soi phe* / *Tiên Tri chỉ soi Sói hay Người* (vs. *soi chức năng / soi bài*).
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* The Seer is shown the target's **exact character card** ([bubbleappstudio.xyz](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFrW881VV50EXdSXEya9J12I0xiuORgI-ZJyMUoJolR56p0Ugqy5KNeHvzs8z7ZpoxIV7Xc81NeMg4ZyiU637QnDVz0m51yCInWS40x7ItM0EkvB4VAhT_VSENwGi6SYY6u3Mb_g80aKhv1cJ9tR5ANia8mAwzQnKB4fw==)).
  - *Vietnamese variant:* Because Vietnamese Ma Sói is heavily shaped by *Ultimate Werewolf*, BoardGameVN rulebooks, and online apps, almost all Vietnamese players expect the Seer to learn **only Team/Faction (*Phe Sói* vs. *Không phải Sói / Phe Dân*)**, via GM thumbs-up / nod vs. shake, never the exact village role. (An extra nuance for mixed/turned roles: whether an infected player or turned Wild Child scans as Wolf or original card.)
- **Prevalence & sources:** **Near-universal in Vietnam** — Vietnamese guides state team-only inspection as *the* standard rule: [dienmayxanh.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHqIjlDTOcTBik4Y_I3PNRIxxS_NiYTsKEUNQ94cmHRFFNGCEf9kisXfWTi__5NPbfxVAZoB_mlYZAw0PTyo4zvFvWhU49Q_FaYa8Fa1gJLsFq4krGD4UN2AttZm3cHqY3NwJ-qkXY7k5CylSJyZ0p9sanB32VDlqIX3PZSjyPgkHSzbu19IcrgkX_oTMwmR2bCN2s=), [studocu.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHGfafMwHjXUROYIfSqzpUEv1qbuycZQtiINwIGgeSvj7efoqPp1fko2yPv4XbHO4NTZdvDGDpXuqlMP8bqS_l2WUxex354RyyLgVDVii3PDW2-adREPUnreuesLhRT9J0y9C9QC75A-45tIBh2_TtPhIp-l-jZFPYP3DdYDK_MEfYsoZwDs7ZAWhTVgjocBTLX3CqdiJ8x9XdgDCsv9jiCq7w=).
- **What the app currently does:**
  - `src/shared/roles.ts:41,49`: Seer card says *"learn one player's true card"*.
  - `src/shared/engine.ts:774-783`: Logs exact `{role}` in chronicle.
  - `src/client/views/GmConsole.tsx:823-865`: Shows the exact role card and name in the GM panel and the `"Show the Seer"` modal (explicitly noting at line 842 *"The Seer only sees the card"* even if `wolfSide` is true).
- **Suggested setting:**
  - **EN:** `Seer sees` → `Team only (Wolf / Village)` | `Exact role card`
  - **VI:** `Tiên Tri soi ra` → `Chỉ phe (Sói / Dân)` | `Đúng lá bài`
  - **Default:** `Exact role card` (official Miller's Hollow) — or `Team only` when VN preset is chosen.
  - **Touches:** `seer` role, `NIGHT` step (`GmConsole` card-show modal + GM prompt text + optional chronicle wording).
  - **Engine impact:** `small` (primarily UI presentation in `GmConsole.tsx:823-865`, plus deciding whether `isWolf(target)` vs `WOLF_ROLES.includes(target.role)` applies in Team mode).

---

### 2. Lật bài hay ẩn bài khi chết (Reveal Dead Players' Cards)
- **Vietnamese name:** *Ẩn bài* / *Không lật bài khi chết* vs. *Lật bài người chết*.
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* Whenever a player dies (night or day), their card is **turned face up** so the whole village knows their role ([fandom.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGTAITGE36AfnTFHdaoSJkhMWWHUEuXNyUuQdkEixl53qjunJPlxFZYihP9py4im1rWojm_It7u9Yi4TuP2NUzXYXYt0i3RpxFcGnzAuejGsWk7HPjfsOwiry5JaFmDaCjgB9fVcxYce32B5i-vjED8e7xztD3HCXe-AC068kwP_PJ4RmBZSheephqd294RCeKBWUqxjEtY), [world-of-board-games.com.sg](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGY2A-Qz-IJcFomp0hJoVbTeNOKQ5ply9z0I9eKWTpzTqH4C8oQH3oPS3dFMX0ngaeiCb-NmU-kjBRDbulP5PsUc3dG10LH_1rFKddpo_FBjFqd4FLLxCNN--YmL85Q-LczZh8YmM8fNoKA1eZBaSUqZiM=)).
  - *Vietnamese variant:* **Ẩn bài (hidden roles on death)** is the majority preference among experienced Vietnamese tables to preserve bluffing and uncertainty, while **Lật bài (reveal on death)** is very common for beginner groups and fast games. Every table agrees on this upfront.
- **Prevalence & sources:** **Near-universal table toggle in Vietnam** — explicitly framed as the #1 pre-game rule agreement on [boardgame.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG9QYtQxQ-GV4aEh_shTKZOhPcpRP3SA1iBlpxVnpnvP0va_TPWiSv5IqO0wYhN8dhtLO5pKeAlV9d3Q6By04W5_zFZfqzGB7Tof9Num3mYhl1CSjW58i4CeAPh_u3rSadY6t_tJjW362pb-Wv6DbC6q3S2YxsL_G9z7wiPXjDEALYJLtTc), [thuthuatchoi.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGTEEAJxgcIsa1CYBegTdaRIvZQcebhWMEhjvdCfMJQgtXrbI3jIyShZdsXIgDPns29ZgtlRmJ8UIUT2-5SbG984rz-CwjeMZZkMHrM2c9Pnajj5CePoK4DoPzlng_fXwvQ--HPq6OuMRsGXnRVXNRtidue_z7gwunaoxWQ7yfyWA==), [studocu.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEEFB618zhoxO3QtpJtIf-Bf1xjd4l88EOpcP6H0YJ7E1tfPwPVM-8LQmCf-V9jh0hG_6yJ-RRczF0ADkFB53FXCvS2BrtgTC77HO4ryfOOz55lS4HFOzzOWZ6KOXZo8dpFRaisbnlK7ui6966DNOrES7exFGkpwwLqWBlQ7RxuuHobO6b9thQp7F_bvKIoiZWzRFATh3Ym_x2yfezGYe6veTwYnhiMMDiO7-1eeKBrZXhhoRgKx91tk6_KuR-_c9ooUub4).
- **What the app currently does:**
  - `src/shared/projection.ts:73-79, 107-108, 135-136`: Always hides dead players' cards (`revealedRole: p.revealed || state.phase === 'GAME_OVER' ? p.role : null`) and strips roles/causes from `publicDawn`.
  - `src/client/views/GmConsole.tsx:1117, 1143`: Instructs GM to keep dead cards face down; **however** `GmConsole.tsx:348, 351, 1204` contradicts this in the lynch/scapegoat confirmation copy.
- **Suggested setting:**
  - **EN:** `Reveal role on death` → `Off (hidden)` | `On (reveal card)`
  - **VI:** `Lật bài khi chết` → `Ẩn bài` | `Lật bài`
  - **Default:** `Off (hidden)` (matches current app behavior & VN majority; easy flip to `On` for official box rules).
  - **Touches:** All roles, `DAWN_RESOLVE`, `DAY_DEBATE`, `projection.ts`, `GmConsole.tsx`.
  - **Engine impact:** `small` (one check in `projection.ts:136` + `publicDawn` formatting + aligning `GmConsole.tsx` copy).

---

### 3. Phù Thủy tự cứu (Witch Self-Heal)
- **Vietnamese name:** *Phù Thủy tự cứu* / *Phù Thủy chỉ được tự cứu đêm đầu* / *Phù Thủy không được tự cứu*.
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* Witch **may heal herself** on any night if attacked by Werewolves and her Healing Potion is unused ([wolfy.net](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGMGTOPFyzhTewcf3MiwDzvA-UgrVRWXtVKqJW5RZg9YcL60ajS0z_8XeQISh3Ck4otW8Eoo50wh6DuzJVoMiyhGywEv1fyQeEXYwJjEOY53ikxlWwaZ26N0k5wNb0X1pDvKiCbrqjjt3nHyqfkv4wyyA==), [poly-ed.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHTQYU2XCPkEzLoeCcoZKEznnwo8ER8HvAz8FO5S_nPL-Dqe_Do-TSlkq-FwMpgHgw8yi26dEjhoN0hSc8FVZ3WyJoiba4MiasZH6FsaGEflbIsBg8ULvFzv-_J7vtWEm6VeE-B6FPGUmpewHeYLccLKHw2Mcvgl_63Y-MMtA==)).
  - *Vietnamese variants:* Very commonly restricted to either **Night 1 only** (*chỉ được tự cứu đêm đầu* — extremely popular from *Langrensha* / VN clubs) or **Never** (*không được tự cứu*).
- **Prevalence & sources:** **Very common** — explicitly listed as the top Witch house-rule split on [dienmayxanh.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFSk3XpcLcQL4otk22qv83D8_jnMF8sjqeOcE6P2ielxHx-cgzuDq38pTYPFFhNGo06-z4hFQLeYIkRJgsnFHQxBJNRY90Pq7zSjMd2Ob6uTwQ7sHBdANmss729O4DU0ClOsvu_XsxKIR9pjJHWkygJDkWocSfgCCAMU57_pOZLEuv5DSOdz1Lin2x2Sd92T-Zyz42E), [thuthuatchoi.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFj6wRJvw-qMZXTgYEhJRZcjPl1dFQ7DsANcCYbWGDo65wy47Si_2D0adhaD0h0qXPZYEteDtlvfNYjF5JMz-Lxi1aXC1yjj025lzFhaQ_mO4k3vbEGbl6VY1fu_6jGcU8x9T7a5ZX7Kpkoeg0IHGDDgnfdKCzm1qeclSVwEak=), [boardgame.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHL2eoEEeIHheXEN5B4-8JHWQm8Idlk3sAlwpVHMBQfdL6Nw1s0OUkG8RwCBHjV9Je-dLariaL76sGaOP4U-CdnZkmmJe3452IrnWTLUkEqfWze2onChHl9EIxkNzp3VziLpYlUTcZHV84oSFV6518B8d7wQ8xDsO1YT6-CCIKlglpz3w_u).
- **What the app currently does:**
  - `src/shared/roles.ts:65`: Summary states *"revive tonight's Werewolf victim (including yourself)"*.
  - `src/shared/engine.ts:548-564`: `WITCH_TOGGLE_HEAL` does not check whether `wolfTargetId` is the Witch or what `state.round` is — self-heal is always allowed.
- **Suggested setting:**
  - **EN:** `Witch self-heal` → `Any night` | `Night 1 only` | `Never`
  - **VI:** `Phù Thủy tự cứu` → `Mọi đêm` | `Chỉ Đêm 1` | `Không được`
  - **Default:** `Any night` (official Miller's Hollow).
  - **Touches:** `witch`, `NIGHT` (`WITCH_TOGGLE_HEAL` in `engine.ts:548-564` + disabled state & explanation in `GmConsole.tsx:1034-1051`).
  - **Engine impact:** `small`.

---

### 4. Phù Thủy dùng cả 2 bình trong cùng 1 đêm (Witch Both Potions in One Night)
- **Vietnamese name:** *Phù Thủy dùng 2 bình cùng một đêm* / *Mỗi đêm chỉ được dùng 1 bình*.
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* Witch **may use both** her Healing Potion and Poison Potion on the same night ([fandom.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEx8cTUTuqIqggG4Zg2A_WugilAYRuIX_x6YHiPRFJCAOUqcMLDzGhSDFPfqEJnUqd4YJufJc7ClZDasWNTY5wTVlPW-kp2UNP6i4YVNGfNH2J_80Hd_eBz6jkmvmwXNMWtBpu-JnhukG8Om5ufs76_), [boardgame.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHAv2MOGFgaN9U5qfV5XSeVomm7IBmKtA5yVuu1jY9g06sy7MQJU1a0S3pOOXyZe_t-5nTYRBrDYJL8EjpbbtI_Z8LtJ8qi5GWp15VNb6B9KFif1MOKjJJCJakZY-oY_SnOyGDt72Whfnid2odCKFG800UkweVtpdEu3SUPDB_pFYAinRYg)).
  - *Vietnamese variant:* Many traditional Vietnamese groups restrict the Witch to **at most 1 potion per night** (either heal OR poison, never both on the same night).
- **Prevalence & sources:** **Very common** — cited as the majority traditional VN house rule on [whoiswolf.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG8UhAdqlqCQ25P7MxDviHsAcA15KMN49zwaky0oXzfNau7kXwzO2YN8TfTufte78vvGPWIYWOuD8nMfU5uExRqIUopxMuRgX93DALDGUmoreg0LCVHFuxKgwH-eJzfxQ==), [dienmayxanh.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHrOULWmkANArmYZfAgrobjVNO5msfs8H-bWBvrhWNW587fOOFsZ-oaiGEBzcqMjaONzt5tXh_NfN0lWu-8DxDjY6O08cXlL_mthtCwRQTvJV070Bb7QQyPnL7BDKCxl316qYUUZLIwK3fHzNXJcsoOC9eWtSF04oByCdU9kLv6bNRWACN2SlsM3fxRvfR_mWb4dtdi), [thegioididong.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGdROSZX0yLq4TYWo6-T22ncOT_slrDuDxEYEpYo_bDOUHsT44KkDKX-ZYnBn3gWORA6_-CH5oaoowplm0LlE9Wdu2ryRsQkuIcDWFb37oSYfpe6Tpjrvw30Mkroh-YFCoQrfBdbO0OygLizU17L8cVpkMLIS_zdX7B4dgDpUUHid6HOp9Iws6rorFow5Fd8i4LpA8JYp6mEyFbunOrDo6ZeQ==).
- **What the app currently does:**
  - `src/shared/roles.ts:65`: Explicitly says *"Both may be used on the same night."*
  - `src/shared/engine.ts:548-578`: `WITCH_TOGGLE_HEAL` and `WITCH_SET_POISON` are independent; both can be active simultaneously.
- **Suggested setting:**
  - **EN:** `Witch potions per night` → `Both allowed` | `One potion max`
  - **VI:** `Phù Thủy dùng thuốc mỗi đêm` → `Được dùng cả 2 bình` | `Tối đa 1 bình`
  - **Default:** `Both allowed` (official Miller's Hollow).
  - **Touches:** `witch`, `NIGHT` (`WITCH_TOGGLE_HEAL`, `WITCH_SET_POISON`, `GmConsole.tsx`).
  - **Engine impact:** `small` (mutual exclusion guard between `pendingNight.witchHealed` and `pendingNight.witchPoisonId`).

---

### 5. Điều kiện thắng của Ma Sói (Werewolf Win at Parity vs. Kill All)
- **Vietnamese name:** *Sói bằng số dân là thắng* vs. *Sói phải giết hết dân* (plus competitive *Đồ biên / Đồ thành*).
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* Wolves win once **all Villagers are eliminated** (parity is not automatic in the strict box wording because Witch poison, Hunter shot, Lovers, or Captain 2× vote can still turn a 2v2).
  - *Vietnamese variant:* Almost every Vietnamese rule page defines Werewolf victory as **reaching parity** (*số Sói ≥ số Dân còn sống* — e.g., 2 wolves vs. 2 villagers ends immediately). A separate competitive/voice variant (*Đồ biên*) lets wolves win by eliminating **either** all Simple Villagers **or** all Special Village Roles (*giết hết dân thường hoặc giết hết chức năng*).
- **Prevalence & sources:** **Very common** — parity win is stated as standard across [lensxoan.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHLWj-66EVp_1PK1W8juIdL1cAhAgyRpOB_tfJdrPZw_R8VtoOahVH256lHFCXMF3IOPHLkv6e46FO34jPEzgPh-XJ0havZQgR38ojRHZzqjw6sJS6taj0SXUfEr5_gNXOLBDQRMIRyfCMlV1Y6BpCN34D-9QxsKnAZsgu), [thegioiboardgame.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHIGNCWmwDKEU8gQxYjiSn_B0haq1QFyddhMfGJ7NMLJZ1-_McUrd7NKZplNlgHETGKmjLrw8f-MrivbWhduZ6xPW4NsIGrHqmnFOIV_pSc73kMfdfpl977YLp1HdazKnj9B6WE4-DVhfj78_jjR53wOoo5UdDf4dl66D5mFv74dL5vDHS39ScHyXno3961H5F0), [slideshare.net](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEDW2rXX8CO-apyWnD8I-yMqoFJG_ndbS4JZm7LDbWDuuxL_vFTplNIwW9dkfPGgdRrBUppaPMzGT2xB-a8Kab0icADfPvSJ2e-5giNJ5zvvC8Iqf3998WNFwH-WXKiYI9w677QezwatX1fX1QCxZ4rJOjAzkJ2haLk4qV0). *Đồ biên* ("kill all gods or all villagers") is referenced in online voice play ([thegioididong.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGr5jGKsdeN0-i8wQ0u4fKi4s5EkZsjCf3XBYO-QoaG-egVLYWDp80vJtkRSt1DLXnyqWxHxYYlzKizJDlkUaULjx_XNeEMwTViJ8g4P1v8uATiyKLMYBiiEeTCgP0hfq0eAtfJrqSwv7yst04K_H5Fw6d2pAG54WCLb4PiKqdSh6OyWwRA5tiYlbOoaDSZKfe0WVfJ8evH-CmcYA8g_JHy)).
- **What the app currently does:**
  - `src/shared/engine.ts:179-187`: Auto-win triggers only when `nonWolves.length === 0`.
  - `src/shared/engine.ts:99-105, 1004-1028`: Already has `wolvesHaveParity(state)` and a manual GM action `DECLARE_WOLF_WIN` once wolves equal or outnumber non-wolves (excluding White Werewolf).
- **Suggested setting:**
  - **EN:** `Werewolves win` → `GM calls at parity / eliminate all` | `Auto-win at parity (wolves ≥ non-wolves)` *(optional 3rd: `Eliminate all villagers OR all special roles`)*
  - **VI:** `Điều kiện thắng Ma Sói` → `Giết hết (Quản Trò tự kết khi bằng số)` | `Tự thắng khi Sói ≥ Dân`
  - **Default:** `GM calls at parity / eliminate all` (current safe default; preserves Captain/Hunter/Witch comebacks).
  - **Touches:** All roles, `evaluateWinner` (`src/shared/engine.ts:107-189`). Note: in Auto-parity mode, still evaluate Mixed Lovers (2 alive) and Piper before parity win, and wait until `pendingResolutions` (Hunter shot) settle.
  - **Engine impact:** `small` (`wolvesHaveParity` already exists at `engine.ts:99`).

---

### 6. Phù Thủy hết Bình Cứu có được biết ai bị cắn không (Witch Learns Victim After Heal Is Used)
- **Vietnamese name:** *Phù Thủy hết bình cứu có được biết ai chết không* / *Phù Thủy mù nạn nhân*.
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* The GM informs the Witch who was attacked so she can decide whether to use her Healing Potion; once the Healing Potion is gone, many groups stop showing the victim (while others still show it so she can aim her Poison Potion).
  - *Vietnamese variants:* Most Vietnamese guides say **still shown** while Poison remains ([thegioididong.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEub3dhZiH4KhB6DKqoyreBxEAzG4K80lfMEyrxxZjwB1WukC41kOzovrZsc7mlsd5dLnhyfo5jC32wo2rXP7q269Z5-0LrvEh6eFrSsX1OWb94OB4ZvGFC2Id8Sws3WAEmzp7CfaG9RxZ7ZXXtPzvNch6-vPkcvkaRb5rDmtH62HhcKzTlp0osFXG1yvPgiC6-oGAbBAOrlfqX3LDmiqshKQ==), [thegioiboardgame.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGSNXCjq6KVofQG_KTNUMMKVszPeqKRiq2-8xBtioYryGrymRKSClMt_wkOlCDyZGjzZXSKLNgzuLAAiQjXCPcUFL3ycAb1wxQQCyU6QjSDauwIDXy4Xblnvw7u9Bn3-GMdjWFKuAIv1SF-oNSJE3-pC6L1emh0gZt87C8FlC3pjn8ZLsVCubQgTUfmtBM6AUdmRA==)), while a notable strict variant (common in *Langrensha*-style VN tables) **stops showing the victim once the Healing Potion is spent** so the Witch can't act as a free information role ([thuthuatchoi.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGfUZRVOajkCIbupwUY4Fvqf_rxpAKRSGeOsKuEgD7p6vFDgd_kV6ShuRswKCqlx8vIEkDVN-O-MiK4xRGSC-a_z4L03PbaoOO492dsu-5c45MTf2I0bxS6zLPG7a82ij9CDB-vkoXoo8aqwXQHknMpyBhhnYRNAJpEEtChaekihA==), [boardgameviet.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHwpFnUM743k02MKoc0frFDzLBApcayaf-US8MsKNiVk_L3Jby8-WEz-on73XbHFf-wdkIlgxUr2lTXpadwR7zex6W-1Wo_1nZHKS0n-OGbvIyxT0H_ceJmla6jCaYn6D-_kx2-kV8osb0WYNMUr2oD_yHbB240llB4fEPktBWnRmeZNb0UVb-)). A rarer "hardcore" variant hides the victim's identity even before healing (Witch only decides blindly whether to save whoever was bitten).
- **Prevalence & sources:** **Common** (specifically the "after heal is used" toggle; blind heal before use is rare). Sources above.
- **What the app currently does:**
  - `src/client/views/GmConsole.tsx:1019-1033`: Always displays `Werewolf victim: {wolfVictim.name}` to the GM during the Witch step regardless of `gm.witchPotions.healUsed`.
  - `src/client/views/GmConsole.tsx:102-107`: Keeps calling the Witch every night with a GM-only note when potions are spent (good anti-metagaming practice).
- **Suggested setting:**
  - **EN:** `Witch learns victim` → `Always` | `Only while Heal Potion remains` | `Never (blind heal)`
  - **VI:** `Phù Thủy biết nạn nhân` → `Luôn biết` | `Chỉ khi còn Bình Cứu` | `Không biết (cứu mù)`
  - **Default:** `Always` (matches current app & VN majority).
  - **Touches:** `witch`, `NIGHT` (`GmConsole.tsx:1019-1033` GM instruction prompt).
  - **Engine impact:** `small` (GM guidance/UI only; no state-machine change).

---

### 7. Thợ Săn: Điều kiện được bắn (Hunter Shot Restrictions — Poisoned / Night Death / Heartbreak)
- **Vietnamese name:** *Thợ Săn bị Phù Thủy độc không được bắn* / *Thợ Săn chết đêm không được bắn* / *Thợ Săn chết theo tình yêu có được bắn không*.
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* The Hunter fires on **any** death (wolf bite, Witch poison, village lynch, or Lover heartbreak) ([fandom.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFEaOLSi9ba8dvUP17GnVKpB6p9g9j3gdMpdYFQRMWcX36HaA4pVPiDvdCfqxM1sLnMOz6_4Zx_WQM_99Gtgaj3t2HkOJgBqALfnglk8w3bthP5zw3qDSMSvMeZ7Phhbham2xovmorIS9yfw49GmsBUwg==), [scribd.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFLyfkcv1q-zuoEFcV6vGPaxmpPkL9Qdbba_EVWy1Z1zH1Cgi4kDe4PguWFvyEM6GfOBQ__Alu_FDRQqj4hJFV1F36aJa-luC14-T1M5NYOvP63b5FIQLkPxoociufNaL_l2_uiZzGB2lHUJgWAg-iA5itQXdiIK_2HRaqNgYD3JDo=)).
  - *Vietnamese variants:*
    1. **Bị Phù Thủy độc không được bắn (No shot when poisoned):** Very common house rule imported from Chinese *Langrensha* / *Ma Sói Voice* and cited as a known VN house rule on [boardgame.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEn7BmOfnLP2x_BmzC58vUZ3GlSAuFGVwLqw0SfuJAuvm-bGAl7WconD1ddsSHNQ5TyJ-uEVVMh19GitOal4BTkEmvcB2DZRtH-1hm3muYCkYsbvRxTu0H1mjIH68hYoyF0gx7B8ETo3pbOE30gh9gY1OnukinKf-_bHDWgnApf2Bw4_KYZ) and [boardgame.vn (Lover/poison note)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGfBdkq0yCCxj1WnglNHsHon9HFpZXU5nAufGN2X-pL9LwV8uSZQSjs9hmAVFgdSQDGWfnn5B9tS7OsfG6HkOatUHg9wiCNw-lApOFk70ppBt6DnM0RB21oEelzJc7eAvL7GpbOpqxqyPIGGfbcv_H7FqBWCfHuEPYMwgmuh5Vz3E_VUAsi).
    2. **Chết theo Cặp Đôi không được bắn (No shot on heartbreak):** Occasionally used alongside the poison ban, though standard VN rules allow shooting on heartbreak ([boardgame.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGfBdkq0yCCxj1WnglNHsHon9HFpZXU5nAufGN2X-pL9LwV8uSZQSjs9hmAVFgdSQDGWfnn5B9tS7OsfG6HkOatUHg9wiCNw-lApOFk70ppBt6DnM0RB21oEelzJc7eAvL7GpbOpqxqyPIGGfbcv_H7FqBWCfHuEPYMwgmuh5Vz3E_VUAsi)).
    3. **Chỉ được bắn khi chết ban ngày (Daytime/lynch only):** No written Vietnamese source found for strictly banning all night shots (most VN guides confirm shooting on wolf bite: [blogspot.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG9qxY-y4s5-DzpWbPYBfM4RBvPPkhSzuQxXIfjONBifcjqLH49ZgnjBNjC2bek6IdLq2uNHBvSmZV0K4TkzOG5PgYNhTXS0GqcfTZxpBb4KGX2nSwADwlJyyXR3iOiTYPEJIu6MjT9wGNuIxA8), [studocu.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFy7UvmzC644BPJY-ITjA8VNDLMiQo6xqYkYAV4zDDmKKLOIBNN1JXu1pOwJBTogJCVLORAgmIfqPckqP2WubyaEXAZqntfTyqanZ8Q3xQGRtCnoLqli6FjbxX8FK4FkhX2EsISSo4cIxythoNHzJP51wxU0D4otXyx3wdZFaZVOGjOwGFPEW6QkBLyah21NxApIhF7JL26zWzlpDMXtiGfI6IeqON-moNfDuciicqCkRmvERFJVYT1JZCg-5ZsQ4pheO1vViCY7P7Ov_hS6JT_wRN5rXXZXm7Dag==)); *inferred* as an occasional casual house rule.
    4. *(Already being added)* **Thợ Săn có thể không bắn** (*Hunter may hold fire*).
- **Prevalence & sources:** **Common** (specifically the Witch-poison restriction; daytime-only is rarer/inferred).
- **What the app currently does:**
  - `src/shared/roles.ts:82`: States Hunter fires on any elimination (Werewolves, Witch poison, village vote).
  - `src/shared/engine.ts:251-253`: `if (p.role === 'hunter' && !state.powersLost)` pushes `HUNTER_SHOT` unconditionally regardless of death cause.
- **Suggested setting:**
  - **EN:** `Hunter cannot shoot if poisoned by Witch` (toggle) — or unified dropdown `Hunter fires on`: `Any death` | `Any death except Witch poison` | `Day lynch only`
  - **VI:** `Thợ Săn được bắn khi` → `Mọi cái chết` | `Trừ khi bị Phù Thủy độc` | `Chỉ khi bị treo cổ`
  - **Default:** `Any death` (official Miller's Hollow).
  - **Touches:** `hunter`, `eliminatePlayers` (`src/shared/engine.ts:201-253`, needs a typed death-cause tag on `Victim`, e.g., `kind: 'wolf' | 'poison' | 'lynch' | 'heartbreak' | 'shot' | 'scapegoat'`).
  - **Engine impact:** `small`.

---

### 8. Thần Tình Yêu (Cupid) tự ghép chính mình (Cupid May Link Self)
- **Vietnamese name:** *Cupid tự ghép chính mình* / *Thần Tình Yêu tự chọn mình*.
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* Cupid **may** include himself as one of the two Lovers ([steamcommunity.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQExO8b2G8NAqqy4L8IFnNa4tkXImW_wSWls-wzOMMejrz-uD2l93KsSEnvCojO7KmUicmLZ0Z94woKM1UeHKoMhT62STokCEcJ6horPZ0RmaaoctO6zDqzJ9fcNktFfZC08KE5JDtYmGualQg3sawDpJQg0CJ2T), [poly-ed.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEXufJlGkMzPkAKtYCnmGXkSzyVOv1soWaIvfJZ_FXbeWbQtCYiIHI8IGHa86fWrsLMtOOErvwlKVom7ISoe24ThWzJigmsJSGjjzvtGHnWv66-6uQnoLLZkZMeRsGj-4moHTC0m8jVFJYT_Qp1SMVhwt6Rbei8IKc3Y8SnTg==)).
  - *Vietnamese variant:* Split between tables — many Vietnamese guides describe Cupid as choosing *"hai người chơi khác"* (two **other** players) to prevent Cupid from locking himself onto a strong player, while others explicitly permit self-linking.
- **Prevalence & sources:** **Common** — documented as a table-agreed rule on [boardgame.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEFKhKQULwHgZHBQlYYyQuqEo4YFamoLTQHueVE8gIkKgWG8W3JfDpMkFB7pt_kIwdPe9-bjxkryUzeo0SuTUkVcI1HDHc7bFgh1Mvg5rbk4b-g42lqBCExZOuhaf9yxOo9nmTp0KKrMlBXzy_lCSxJpJX8kPmVRUi44PpLE2nd0fbqVnAg), [thuthuatchoi.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQH1vtr3RPTI0hyJHg958JV64k3pVPN08lGUsPXfieprPVQv8Nd8QqYvSgRXtUJeehELo3gUFrk0sb0epGn8-OMIQ-rBLGURGwwgN5pzEIpZh_ZMT8js9xXSHJETHaE9_lTJBLU-rVUTNvEpdpE-QhAWgpqDiDlz_tcj-Wciq74t_tnIRe31TEWT8oUwt8RnNDSRwF7upk3A_bNc4sWFNI2TLA==), [thegioididong.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQET-KtkmFghHTjDZ9i4vgPXdfDqECvhhiEhnC7yIlrpSvE0ncKARzwGOsS0EVFZImL8MBnD1wGaNKh68k0Plh-xvQYQJeygKXlOmCZXDnpBA6jpQPjKK64KIHpRqpkiRcOVqQRfdRtIfXdJpVdO-yx72tVPBP7nUo4EQs-UM-dWatyLbB6O-dGrr71na_qm_mGtfXpcyTdrkugFpqe8XVEVvA==).
- **What the app currently does:**
  - `src/shared/roles.ts:98`: *"link two players (you may include yourself)"*.
  - `src/shared/engine.ts:491-514`: `CUPID_TOGGLE` accepts any living non-host player, including Cupid.
- **Suggested setting:**
  - **EN:** `Cupid may link themselves` → `On` | `Off`
  - **VI:** `Thần Tình Yêu được tự ghép mình` → `Bật` | `Tắt`
  - **Default:** `On` (official Miller's Hollow).
  - **Touches:** `cupid`, `NIGHT` (Night 1 — `CUPID_TOGGLE` in `engine.ts:494-495` + button disable in `GmConsole.tsx`).
  - **Engine impact:** `small`.

---

### 9. Hòa phiếu & Bỏ phiếu trắng / Không treo ai (Tied Votes & Skipping the Vote)
- **Vietnamese name:** *Hòa phiếu (huề phiếu)* (*bầu lại* / *không ai chết* / *Trưởng Làng quyết định*) & *Bỏ phiếu trắng / Skip treo cổ*.
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* No explicit "skip vote"; on a tie, the Captain breaks the tie (or, with *New Moon*, the Scapegoat dies; otherwise nobody is eliminated).
  - *Vietnamese variants:*
    1. **Hòa phiếu → Bầu lại 1 lần (Revote among tied players)** before falling back to no elimination — very common in Vietnam so days don't stall ([vanphongxanh.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEgi21IOhCk1BTJHkZb68sRihNGmibAWtCmrrcawk8ASpLsTjrVfVfAwrojfUy8bfmdAsAcMgWg7-MnxHmcgWE_ACJXdELIhrZFgDZSM9ktlITGK5ocLThP04fFEU0mdYofwUU=)).
    2. **Bỏ phiếu trắng / Không treo ai (Intentional skip vote)** — especially on Day 1 when the village lacks clues ([blogspot.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG-Ux9VqL2RuzUarH2wUBwquJiDg9V9Lo5VQ8LSNW_NBg4JqypUm_lk_wmOMJFP3fD9Gtoq4JqbO5YAQDtLZ_Ee3KIlRXYsgFDF93Bq_nsWxozYaLJd2GfHOdPHxJUXf5nvQW1PZxvqAKJfbDPj)).
- **Prevalence & sources:** **Very common** — [vanphongxanh.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEgi21IOhCk1BTJHkZb68sRihNGmibAWtCmrrcawk8ASpLsTjrVfVfAwrojfUy8bfmdAsAcMgWg7-MnxHmcgWE_ACJXdELIhrZFgDZSM9ktlITGK5ocLThP04fFEU0mdYofwUU=), [blogspot.com (ties)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQF2hSOlVAR-6YDWqGLDAGKPxD_wIgEYyTgqezZoKo-vyP6KF5tZzwvUPpXgYAJe5bCOkHTWp5-Nw9Np-GLWXZ4ZlkuFjGZEkRjaGAoanou8Uc6rePdqeCud18zeSVD86fXMQLuS3zpO3HXk-M0=), [blogspot.com (skip/blank vote)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG-Ux9VqL2RuzUarH2wUBwquJiDg9V9Lo5VQ8LSNW_NBg4JqypUm_lk_wmOMJFP3fD9Gtoq4JqbO5YAQDtLZ_Ee3KIlRXYsgFDF93Bq_nsWxozYaLJd2GfHOdPHxJUXf5nvQW1PZxvqAKJfbDPj).
- **What the app currently does:**
  - `src/shared/engine.ts:1030-1035`: `SKIP_VOTE_TO_NIGHT` ends the day with nobody eliminated, **but** hardcodes the chronicle entry `"Day vote ended in a tie — no one was eliminated."` (and `GmConsole.tsx:361` hardcodes `"The vote is a tie."`).
  - `src/client/components/VoteCounter.tsx:150-192`: Only offers `Nobody is out` once a tie exists (2+ leaders), not when the village skips with 0 votes or votes blank, and has no "Revote tied players" mode (GM must tap Clear manually).
- **Suggested setting:**
  - **EN:**
    - `On a tied vote` → `Nobody out` | `Revote tied players` | `Captain breaks tie` (with Scapegoat overriding when alive & enabled)
    - `Allow skipping the vote (no lynch)` → `On` | `Off`
  - **VI:**
    - `Khi hòa phiếu` → `Không ai bị treo cổ` | `Bầu lại nhóm hòa` | `Trưởng Làng quyết định`
    - `Cho phép bỏ phiếu trắng (không treo ai)` → `Bật` | `Tắt`
  - **Default:** `Nobody out` + `Allow skipping: On`.
  - **Touches:** `DAY_DEBATE`, `VoteCounter.tsx`, `SKIP_VOTE_TO_NIGHT` (accept optional reason `'tie' | 'skip'` for accurate chronicle text).
  - **Engine impact:** `small`.

---

### 10. Trưởng Làng / Cảnh Sát Trưởng: Trọng số phiếu & Xé huy hiệu (Captain Vote Weight & Destroying Badge)
- **Vietnamese name:** *Trưởng Làng / Cảnh Sát Trưởng* — *2 phiếu* vs. *1,5 phiếu* vs. *chỉ phá hòa*; *Xé huy hiệu* (không trao lại khi chết).
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* Captain's vote counts **2×** (and breaks ties); on death, the Captain **must** appoint a living successor.
  - *Vietnamese variants:*
    1. **1,5 phiếu (1.5× vote):** Very popular from *Ma Sói Voice* / *Langrensha* — breaks ties without letting 1 vote overpower 2 votes ([blogspot.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGDpnsu7ZknlFZSCy5gkZbPjinObhDRkwEdIEgTWJakP73Dwvn8f6kFsWKbxbHh2ljh3IkL_i3Y2wQgkWkTYWHl-CTqHE6hsGlp7INzN3rrfqlSWM8b7xHzXl3OXjYVl1VdQmmOu2GzqGWEIz-yHIWNi7De-KGlA_BUUQLp6Nwersf_sjkx-v8=), [thuthuatchoi.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGoJtTeqzO3BySbepSEUhFWsioreiqJYVXiqsx6pkFw8ZIyj7beLlWbxjIPXPBfDjfWCz13Wsh2tD6CNutWm1LAXY-_MAAdWU9fT6GxEvW8Ax-iDLQwx7px7yN09psxFVmufRek9H2BaExseT2VUvZUADhwijK2qZVJw-6C_LCau4-QjW0hdjZdok5_YQYnm3rMJuea_OuAnca6kYgEdkXU)).
    2. **Chỉ phá hòa (Tie-breaker only, 1× normally):** Mentioned on [blogspot.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGDpnsu7ZknlFZSCy5gkZbPjinObhDRkwEdIEgTWJakP73Dwvn8f6kFsWKbxbHh2ljh3IkL_i3Y2wQgkWkTYWHl-CTqHE6hsGlp7INzN3rrfqlSWM8b7xHzXl3OXjYVl1VdQmmOu2GzqGWEIz-yHIWNi7De-KGlA_BUUQLp6Nwersf_sjkx-v8=).
    3. **Xé huy hiệu (Destroy/tear the badge on death):** Dying Captain may destroy the badge instead of passing it to a suspected wolf ([blogspot.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGDpnsu7ZknlFZSCy5gkZbPjinObhDRkwEdIEgTWJakP73Dwvn8f6kFsWKbxbHh2ljh3IkL_i3Y2wQgkWkTYWHl-CTqHE6hsGlp7INzN3rrfqlSWM8b7xHzXl3OXjYVl1VdQmmOu2GzqGWEIz-yHIWNi7De-KGlA_BUUQLp6Nwersf_sjkx-v8=), [thegioiboardgame.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGnroY2woKwqygQNPIR8ZHKqk6tjDs_UAUQosvgNoXx465rQbUgntZi8_9L4bbIXBLbJoDzdr4IrMMobtmHmTlkPFQypezvF32xTnnmZb8vZhb6VwKcwZjru-ijbU_yatQFcAoT3sv78yKc_lGdq9Al8FOsUjxAKTF8_nk2Qjs8upHHJ8b3APzRROWH6YtQz1SWx_aFwTPtwhFY7KlL)).
    4. *(Already supported)* Playing without a Captain at all (`SKIP_CAPTAIN` in `engine.ts:430-435`).
- **Prevalence & sources:** **Common** (especially 1.5× vote and *xé huy hiệu* in larger/experienced VN groups).
- **What the app currently does:**
  - `src/client/components/VoteCounter.tsx:30`: Hardcodes Captain vote as `2`.
  - `src/shared/engine.ts:254-257, 933-939`: `CAPTAIN_SUCCESSION` requires picking a living player (`targetId`); there is no option to destroy/tear the badge.
  - `src/shared/engine.ts:430-435`: `SKIP_CAPTAIN` already lets a table skip Captain election.
- **Suggested setting:**
  - **EN:**
    - `Captain vote weight` → `2 votes` | `1.5 votes` | `1 vote (tie-breaker only)` | `No Captain`
    - `Dying Captain may destroy badge` → `Off` | `On`
  - **VI:**
    - `Phiếu Trưởng Làng` → `2 phiếu` | `1,5 phiếu` | `Chỉ phá hòa` | `Không dùng Trưởng Làng`
    - `Trưởng Làng được xé huy hiệu khi chết` → `Tắt` | `Bật`
  - **Default:** `2 votes`, `Destroy badge: Off` (official Miller's Hollow).
  - **Touches:** Captain mechanic, `VoteCounter.tsx:30`, `CAPTAIN_SUCCESSION` in `engine.ts:911-955` (allow `targetId: null` when destroying badge).
  - **Engine impact:** `small`–`medium` (tiny engine tweak for `null` succession + updating `VoteCounter` arithmetic for `1.5`).

---

### 11. Già Làng: Điều kiện làm mất chức năng Dân Làng (Elder Power-Loss Trigger)
- **Vietnamese name:** *Già Làng chết mất chức năng* / *Thợ Săn có mất súng khi Già Làng chết không*.
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* Elder has **2 lives against Werewolves** (1 against lynch/poison/shot). Villagers lose their powers **only if killed by the village** (lynch, Witch poison, Hunter shot) — NOT if Wolves bite him twice ([fandom.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEDPUtlzDj_Wf8-n8_Q_qIgGg8Ey4FKhvzI1CkS1NU5xN17EbvskcqY_z5M5ZCrSqr7NK5t3xUlJiQ-X3KgJDkFzWNhfHX0fJqL7AR5dsT4l2qdyBZZjfCd0GBYZkt6xh7ZjBtZEnJL0Zwc81LCNxpz)).
  - *Vietnamese variants:* Multiple popular VN guides state that **any death of the Elder** (even a second Wolf bite) strips village powers, and several explicitly **exempt the Hunter** from losing their shot ([thuthuatchoi.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQH18DD63FF0jFVtVGfImfJxKpcZBaszEdOSSib9fZBhnzYjuR5CdwFpdraHcSwB_UE96LbDlilcblSIt9FYhJ9UwE-9y_ronHU-ajl9zW4tk6kM0YeMCG4I2uY0ojbtA_r5tABN8nOSF-TOXJFJQlSLcNA5NEhdHrgWfEJqfO6IDCF5ByrkQAKBK0s=), [blogspot.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEDNv4xHyyr6pEEWZKXzLfUX239hwlnZ-wLaOrbFUayTHrTtaSRCpyWgu3KThDl3z7qjS_vAceAz9umEN5USTHV5M094cz160JmcVVj_3XNy-_gnreYcraO8kCkWDR-8PQcBWWxcGgMp8lrewE7), [scribd.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGVH84lVYQKfel3-RYF2kqTbafXMG4_kWRdxf8QKJiBKlPax_SOP5mB_B0Geb2oESUJd8r16IZsgU6hg4LDNAq1QMpo7nkJq2eVnNXmF7GHZdGpV37t7jUfSzsmXAewFxLZQiQx_kc=)). Some casual groups also disable the power-loss penalty entirely so the Elder is purely a "2-life villager".
- **Prevalence & sources:** **Common** whenever Elder is included. Sources above.
- **What the app currently does:**
  - `src/shared/roles.ts:162, 470-483`: Official rule; `VILLAGE_POWERS` includes `hunter` (line 473).
  - `src/shared/engine.ts:236-243`: Triggers `state.powersLost = true` only when `p.role === 'elder' && item.byVillage`.
- **Suggested setting:**
  - **EN:** `Elder's death strips village powers` → `If killed by village (official)` | `On any death` | `Off (2 lives only)`
  - **VI:** `Già Làng chết làm mất chức năng` → `Khi bị dân giết (chuẩn)` | `Mọi cái chết` | `Tắt (chỉ có 2 mạng)`
  - **Default:** `If killed by village (official)`.
  - **Touches:** `elder`, `eliminatePlayers` (`src/shared/engine.ts:236-243`).
  - **Engine impact:** `small`.

---

### 12. Kẻ Trộm: Bắt buộc chọn Ma Sói khi có 1 lá Sói thừa (Thief Mandatory Wolf Pick)
- **Vietnamese name:** *Kẻ Trộm có Sói là phải lấy* (vs. *cả 2 lá là Sói mới phải lấy*).
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* The Thief must pick a Werewolf **only if both** spare cards are Werewolves.
  - *Vietnamese variant:* Vietnamese guides influenced by Chinese *Langrensha* state that if **at least 1** of the 2 spare cards is a Werewolf, the Thief **must** take the Werewolf card ([blogspot.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGJI3hYfzms05gi8P1INC3SLpQdAqsNLSdx30ppBlEssFS30JyacMCwUtVRU0rYOVwZlkE0EerajxHacdo0m6zRuxmmZ8d7Y6UDlraljHmNzDLUNSJ6LvRHs4_-3eUeIiXGtthGGcYr1iskiBQD)).
- **Prevalence & sources:** **Common** whenever Thief is played (and prevents games with missing wolves). Source above.
- **What the app currently does:**
  - `src/shared/roles.ts:146` & `src/shared/engine.ts:700-717`: Forces swap only when `spareCards.every(c => c === 'werewolf')` OR when 0 wolves were dealt to players.
- **Suggested setting:**
  - **EN:** `Thief must take Werewolf` → `Only if both spares are Wolves` | `If any spare is a Wolf`
  - **VI:** `Kẻ Trộm bắt buộc lấy Ma Sói` → `Chỉ khi cả 2 lá là Sói` | `Khi có ít nhất 1 lá Sói`
  - **Default:** `Only if both spares are Wolves` (official Miller's Hollow).
  - **Touches:** `thief`, `NIGHT` (Night 1 — `NEXT_NIGHT_STEP` in `engine.ts:700-717` + `GmConsole.tsx:806-819`).
  - **Engine impact:** `small`.

---

### 13. Sói Cha Bị Nguyền: Người bị nguyền giữ hay mất chức năng cũ (Infected Player Power Retention)
- **Vietnamese name:** *Bị Sói Nguyền hóa sói có mất chức năng không*.
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow (Characters):* The infected player joins the pack **and keeps any village power** they had (e.g., an infected Seer still inspects).
  - *Vietnamese variant:* Many Vietnamese tables rule that an infected villager **loses their original village power** and becomes a plain Werewolf for balance, because a wolf Seer/Witch/Defender is considered too oppressive ([scribd.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHP-lxPHbmd7ufao8BsK5na8AgUFv0hfCgnPbyt3IPbJXU7R8932escOiPNOQ1TCBY9KzPiAzSquCWryy8HlswcKeCkj4SomJrGWVtb9ynNuFvGPHnd66P3CoK-yv-RQU7MHyyjBhKQaz8rPoia)).
- **Prevalence & sources:** **Common** when `accursed_wolf_father` is enabled. Source above.
- **What the app currently does:**
  - `src/shared/roles.ts:273`: *"keep any power they had."*
  - `src/shared/engine.ts:825`: Sets `turned.wolfSide = true` while keeping `turned.role` untouched.
- **Suggested setting:**
  - **EN:** `Infected player keeps original power` → `On (official)` | `Off (becomes plain Werewolf)`
  - **VI:** `Người bị nguyền giữ chức năng cũ` → `Bật (chuẩn)` | `Tắt (thành Ma Sói thường)`
  - **Default:** `On (official)`.
  - **Touches:** `accursed_wolf_father`, `NIGHT` dawn resolution (`engine.ts:821-831`: if Off, set `turned.role = 'werewolf'` instead of only `wolfSide = true`).
  - **Engine impact:** `small`.

---

### 14. Ma Sói bỏ lượt cắn, tự cắn & Đêm đầu không giết (Wolf Pass, Self-Bite & Night 1 Truce)
- **Vietnamese name:** *Sói không cắn (bỏ lượt)* / *Sói tự cắn đồng đội* / *Đêm đầu không giết*.
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* Wolves hunt a living non-wolf villager every night; they do not devour their own packmates.
  - *Vietnamese variants:*
    1. **Sói tự cắn (Self-bite / bite packmate):** Widely played tactical move in Vietnam (*tự đao* / *tự cắn*) to bait the Witch's Healing Potion and earn "silver water" (*nước bạc*) trust ([thegioiboardgame.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGfVX0tCJwj4ntN7DS6F2y5YGZSvE5D4B_u4IL7Hj1luAZKY2DbRTX5cPol__leLI7Ymo_aGdf3wQ1djovmKs9OMO41_O2Nj3s2w1iAgE7qATSEQE6K88QMJlitCZjoTS0uonA6M4z9uXvLc_-QfO3UQnMC3hMs_I1sjloroemiyJlxfz5Xb1xMIbs2R_Uj4DKQ)).
    2. **Sói không cắn (Optional no-kill / empty knife):** Allowed in many VN tables to create a bluff "peaceful night" ([thegioiboardgame.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGfVX0tCJwj4ntN7DS6F2y5YGZSvE5D4B_u4IL7Hj1luAZKY2DbRTX5cPol__leLI7Ymo_aGdf3wQ1djovmKs9OMO41_O2Nj3s2w1iAgE7qATSEQE6K88QMJlitCZjoTS0uonA6M4z9uXvLc_-QfO3UQnMC3hMs_I1sjloroemiyJlxfz5Xb1xMIbs2R_Uj4DKQ), [thuthuatchoi.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGZro5f2HQxObOUWvCGXjjFunbhE41qWpKDRmR8uYY1f5kZKfITSWtNWiM6WJqcmZY4IPDlO_ZMvfhTlmaoyG-3QS1seiTRlzMvFMxG8DyXWSLKJElDOH_JkCCsaQ4dLqZEY0pb_9KpdNCkTAlzrAtM5id6KyyhFDV1KfCy7ouEhA==), [reddit.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEUWu5pL6sSoCPAQT-8dqQxm9l-xsfkXKgjNHgtIA5IcipOUtZP0wBdRY_YsMyWabvbo4m9T_0FAQvFDkE-GK5p9--Acn7A9ANxvidRGghWEuHT9RLwz_5VqeA6ci_DSb3rGxFkkrT-lsmkrXDMx6Cl2l4jOYLe87nqh7BH2onjOJt8VUn3mdAUu1veImntkBI7lWq3X-h8HtZlH5t2RKvN)).
    3. **Đêm 1 không giết (Mandatory Night 1 no-kill):** *No written Vietnamese source found* (Vietnamese rule sites generally state Wolves hunt on Night 1 so the village has Day 1 information, and Angel requires Night 1 / Day 1 death). *Inferred* as a casual party-game house rule so nobody sits out before speaking on Day 1.
- **Prevalence & sources:** **Moderate** (Self-bite is common in experienced/voice-influenced groups; optional no-kill is moderate; mandatory Night-1 truce is rare/inferred).
- **What the app currently does:**
  - `src/shared/engine.ts:531`: Explicitly blocks wolf self-bite (`if (isWolf(prey)) return error: 'The pack never hunts its own.'`).
  - `src/shared/engine.ts:784-795` & `GmConsole.tsx:220-221`: Already allows advancing Night with `wolfTargetId === null` (only shows a GM confirmation warning, no hard block; though there is no explicit "Nobody tonight" clear button on the Werewolf step once a target is tapped).
- **Suggested setting:**
  - **EN:**
    - `Werewolves may target a packmate (self-bite)` → `Off` | `On`
    - `First night: no Werewolf kill` → `Off` | `On`
  - **VI:**
    - `Ma Sói được tự cắn đồng đội` → `Tắt` | `Bật`
    - `Đêm 1 Ma Sói không cắn` → `Tắt` | `Bật`
  - **Default:** Both `Off`. (Also add a `Nobody tonight` / `Không cắn ai` clear button on the Werewolf step.)
  - **Touches:** `werewolf`, `NIGHT` (`WOLF_TARGET` in `engine.ts:526-536`, `buildNightQueue` or Werewolf step prompt on Night 1).
  - **Engine impact:** `small`.

---

### 15. Thằng Ngốc: Bầu lại ngay hay kết thúc ngày (Village Idiot Revote After Reveal)
- **Vietnamese name:** *Treo nhầm Thằng Ngốc có bầu lại không* (also watch for confusion with *Thằng Ngố / Kẻ Chán Đời*).
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow (New Moon):* When voted out, the Village Idiot flips their card face up, is spared, loses voting rights, and **the day ends** (no second lynch).
  - *Vietnamese variant:* Some Vietnamese rule guides specify that once the Village Idiot flips their card and is spared, **the village immediately discusses and revotes** to lynch someone else that same day ([scribd.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQExIBiXhasrfkQ3k-JwcQAOc5iE-aHyfbegWDc3aiXnKz9chSckacqCguIqvpabf6kg4g9Z6PwRyRMhDIg0pfTBVLEeG2y9PLLhHkxKWSqhSEgnLJcOkNIT722PtWbWIaCsrhpogDZd6vDaA_xIWf7tBIdmpoeHfuMbujGCgnRLpiHZT5dhogqgNwZpsoNjcL20)).
  - *Important terminology note:* Many Vietnamese players confuse *Thằng Ngốc* (**Village Idiot** — Miller's Hollow, spared and loses vote) with *Thằng Ngố / Kẻ Chán Đời* (**Fool / Tanner** — Ultimate Werewolf / Wolvesville, **wins alone** if lynched: [fandom.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQF8HjMXTwTe81a4SJkmtyh16xmYqHnhSBjtxOh1p1PthVQ-M_PND1ZQC7-_7gyCkbignAqUE98Yeh_OCfqDrrEOOpC09Pj6aC2X9DqN5X5uVYpKipND_N8DQgaSA43BKf2zlWilfqhfiP-HlQ==), [thuthuatchoi.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQF_DZ9kizgrYFWugq88QI2W2tPtlDb7xDsDJWAig5p8m_nfKe85vHvCFOi5Oyr99cqP8hqSW5pGYh2Y4l9gnh09rVWKfKio6j0FZuGhEfR2W3Gyq20NMJmyr7YT1VK69pyra1pzxSg-M93X14hC_5-jej9ywBm2zoqIAEQlV3iapx7eLQn8k0IZ9xpOeuNzaGjb26g4XxkP6my9nHPFLoVk5w==)). Keeping the Village Idiot role description crystal clear prevents confusion; optionally, a separate role or variant toggle could cover Tanner/Fool later.
- **Prevalence & sources:** **Moderate** when Village Idiot is in play. Source above.
- **What the app currently does:**
  - `src/shared/engine.ts:979-990`: Sets `condemned.revealed = true` and immediately calls `endOfVote(state)` (ending the day unless Stuttering Judge was armed).
- **Suggested setting:**
  - **EN:** `When Village Idiot is spared` → `End the day (official)` | `Revote immediately`
  - **VI:** `Khi treo nhầm Thằng Ngốc` → `Kết thúc ngày (chuẩn)` | `Bầu lại ngay`
  - **Default:** `End the day (official)`.
  - **Touches:** `village_idiot`, `DAY_DEBATE` (`LYNCH_PLAYER` in `engine.ts:979-990`).
  - **Engine impact:** `small` (skip `endOfVote(state)` and stay in `DAY_DEBATE` + reset `VoteCounter`).

---

### 16. Cô Bé: Nhìn lén từ Đêm 2 & Không thể cứu khi bị bắt (Little Girl Peeking Rules)
- **Vietnamese name:** *Cô Bé ti hí chỉ nhìn lén từ Đêm 2* / *Cô Bé bị bắt không thể cứu*.
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* Little Girl may peek during the Werewolves' turn on **any night**; if caught, she dies immediately instead of the wolves' victim.
  - *Vietnamese variants:*
    1. **Chỉ nhìn lén từ Đêm 2 (Peeks from Night 2 onwards)** so Night 1 stays balanced, and **neither Defender nor Witch can save her if caught** ([blogspot.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQH0mneub9E-vNjLA_Oa3-e11PrSnCwKtr_Vf3E7gbYowKqFjBjTbz6lwr5m2gPJSQAZa2ozUVxLu0RP_DX-SW7br3v8sNxtNKpWXH4OdyBpS0SqQb6B3sSyETGG8429vpu2p7t4cik1SK5xalg=)).
    2. Note that many Vietnamese offline tables simply **omit Cô Bé** from the deck because peeking is hard to referee ([boardgame.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHICJJT3MAFb0Gb3Vvog6fY_aUiKWWQyfsdkQoeq3BI3vivgY_WYHrR64W2N2Si2GMcim-Eq8bCZSh1RcgzWf4cbLhzCo29cnPfmYFFlb7j5t-fAlm7-TqzhFJ0KWzhZi-8ZXjXhqSlczmHZnPXD4xzuMECvqa6-5WvHWSe3WIrT2Tu0ik=)).
- **Prevalence & sources:** **Moderate** (among groups that actually include Little Girl). Source above.
- **What the app currently does:**
  - `src/shared/engine.ts:538-546`: `TOGGLE_LITTLE_GIRL_CAUGHT` is enabled on Night 1 as well.
  - `src/shared/engine.ts:806`: Defender's shield does **not** protect a caught Little Girl (`!pn.littleGirlCaught`).
  - `src/shared/engine.ts:556-562, 832`: **Witch CAN currently heal a caught Little Girl** (no `!pn.littleGirlCaught` check on `WITCH_TOGGLE_HEAL`).
- **Suggested setting:**
  - **EN:** `Caught Little Girl can be healed by Witch` → `Off` | `On` (and optional `Little Girl peeks from Night 2 only` → `Off` | `On`)
  - **VI:** `Phù Thủy cứu được Cô Bé bị bắt` → `Tắt` | `Bật` (`Cô Bé chỉ nhìn lén từ Đêm 2` → `Tắt` | `Bật`)
  - **Default:** `Witch heal caught Little Girl: Off` (matches VN source & Defender behavior), `Night 2 only: Off` (official).
  - **Touches:** `little_girl`, `witch`, `NIGHT` (`WITCH_TOGGLE_HEAL`, `TOGGLE_LITTLE_GIRL_CAUGHT`, `GmConsole.tsx:978-994`).
  - **Engine impact:** `small`.

---

### 17. Cặp Đôi biết vai của nhau & Cupid thắng cùng Phe Thứ Ba (Lovers Role Visibility & Cupid Win Condition)
- **Vietnamese name:** *Cặp Đôi biết chức năng của nhau* & *Cupid thắng cùng Cặp Đôi (phe thứ 3)*.
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* On Night 1, Lovers only open their eyes to **recognize each other's faces** (not cards), and Cupid stays on the Village team unless Cupid linked himself into a mixed couple ([boardgame.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGBW6JvDkTSDG6YN-t_GxJl5gogHTLbU_7JfTzbkptLkGeiDOouv1WMsi0s5yZ4CKCgXAPlfRtrEFb_cJpIKl9RMvgxQKN5uMHboxbACwa2JZe-m7aS8EPjQC8OSkBQAs0j8J_YQclhGv_TpUxhxSZU4MU3SfYWVFDFw_h2yO2FUgYBsDAl)).
  - *Vietnamese variants:*
    1. **Cặp Đôi biết vai trò của nhau (Lovers learn each other's roles):** Common in online-influenced VN groups (and shown on some VN blogs: [boardgame.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHeuY2CCn0ou4gtaiP44zVsWNpSfackZJTzXU99I1r0gjeEl6PlSzKiP9BJHF1Bq2E7TRyP8fjBzq2plONl1BiUNHRI-nk0auH2Ttk6BShZ16GjfWlMwt57oVGMh1HDF7RmeEdkcYqY6SNK-QDLeeMWBurHOZ-xMszs3B6XcRF9OTDTTVTF), [fandom.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFAhOvxq9v4eKTRDLf-pO8hM2EM59kIiH_Z3VjOBUZa_gC8YaDFWYJPcpg97EsVxXDTNhUC4i1dfABg8XmHHz30-nf-QBOtXvTKz--hJiKORKz8RBydglQzmxDTN702Nzdt_Gxp9UHOHZZpXJhoK89sMsJz6yEidpVS0SLgopX6ng3fVkcKUdj-1d7zSGt-DVBWRAF7rc2iM4VeY6A46koKHO4xglTMavELfH9WnlhT)).
    2. **Cupid thắng cùng Cặp Đôi phe thứ ba (Cupid joins mixed Lovers' win):** Some VN groups treat Cupid as winning alongside the mixed couple (alive as 3 survivors, or winning even if Cupid died earlier) ([fandom.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFAhOvxq9v4eKTRDLf-pO8hM2EM59kIiH_Z3VjOBUZa_gC8YaDFWYJPcpg97EsVxXDTNhUC4i1dfABg8XmHHz30-nf-QBOtXvTKz--hJiKORKz8RBydglQzmxDTN702Nzdt_Gxp9UHOHZZpXJhoK89sMsJz6yEidpVS0SLgopX6ng3fVkcKUdj-1d7zSGt-DVBWRAF7rc2iM4VeY6A46koKHO4xglTMavELfH9WnlhT), [blogspot.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQE6WM81LuS_EFSOM-nDv0g_CkmmwttvdfgNap9za9cIsz8L88d3v5n1ERpXz7H3YMwUEH1Bkca4vmeBETP-PW5Vyvbn_-gTLmwhMpL47vsrEEIbiuKjUHUQYbPn7FemMw-yjfWmhGulsXgdnsQS)).
- **Prevalence & sources:** **Moderate**. Sources above.
- **What the app currently does:**
  - `src/shared/projection.ts:91-94, 124`: Sends `loverPartner: string | null` (partner's name only, not role).
  - `src/shared/engine.ts:146-157`: Mixed Lovers win only when `alive.length === 2` and those two are linked; Cupid is not included in the 3-survivor check.
- **Suggested setting:**
  - **EN:**
    - `Lovers see each other's role` → `Off (names only)` | `On`
    - `Cupid wins with mixed Lovers` → `Off (Village team)` | `On (wins as trio)`
  - **VI:**
    - `Cặp Đôi thấy vai của nhau` → `Tắt (chỉ biết mặt)` | `Bật`
    - `Thần Tình Yêu thắng cùng Cặp Đôi khác phe` → `Tắt` | `Bật`
  - **Default:** Both `Off` (official Miller's Hollow).
  - **Touches:** `cupid`, `lovers` step, `projection.ts:91-94`, `evaluateWinner` (`engine.ts:146-157`).
  - **Engine impact:** `small` (role visibility in projection) to `medium` (3-player Lovers+Cupid win condition edge cases).

---

### 18. Bảo Vệ: Tự bảo vệ & Bảo vệ 2 đêm liên tiếp (Defender Self-Protect & Repeat Target)
- **Vietnamese name:** *Bảo Vệ có được tự bảo vệ không* / *Bảo Vệ 2 đêm liên tiếp*.
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* Defender **may protect himself**, and **may NOT protect the same player (including himself) two nights in a row** ([scribd.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEGZFYVNKTEmdUFYN7Y8Q2fnQsmxU9MCKZhmM8SyGli4f50sdnqyOXCExeFeoWDq3Fq4PGJmc2OwPFsd4YI3fKfca7ux9lPCJiHBq0kbg-OiMZGrCKWMNuhODpVQ_6S8zBBb4pYDf8k-TytDrgSgixUJgGMSyWpvJim74Jao1FfMag=)).
  - *Vietnamese reality:* Every major Vietnamese guide confirms **this exact official rule** — CAN self-protect, CANNOT protect the same player two nights in a row ([dienmayxanh.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEmzRxjtTC4XXOb3rKV5psrjot_TSEYILFIMl5SrxkvfkqTd-s3flj6NUUt6j_-vaoY156AHGLe5sPanhn4rxbDmarkRJRkeIFSA3enSYoBnMn30WJRFyypGsyEvFYagueLHHOBCx5QVah9lZUVoK_Qn6GTpm976p_LkB4_YWpXkL62w9kBiloBkZ6kfNhgSXn9Wyo-), [viettelstore.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHCnC0J0ZeudauMvilpPwNkssoP0zXsuPHeWJpOgBQcsMvtelcuXKSYIWgAvJNhi1LHbdgcWuxNQj0YiK9KMM1Sxasp1TXiErkQ0qv3RL2_8P5M1eh5NEYxDadA0KkB2BhAxCE1Vxw=), [blogspot.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHN_fqKMP1k68IdHT5r_5l66ZCjVB2RFUsdYwi0DR-F5icLxI7AReMfZkfXmDfpZz2JBsU7sma1R7f3Zp6KGjaVo7Sl1aVDskU_JCcYOgThfyPZgVNf0DI5LgEhplJy7nyn3-XXXHpHnd4-mlaG), [lienhiepthanh.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFmkRJQgvhSvRWK3uhG-jXxV0ae3k2hobOqJCeeoHyQlFBYLEb2Ps8M3pzHprT2330u1_jCAmoFjiHoqd_OnfigS0rMLto_8fOXetn4iMERN6T8UynX-egsoz4BprngXM5rX0ExKQPGF_Ll4wFSk1urKrAtv6VdO6GoGDGRBGFDwa233Q==)).
  - *House-rule overrides (no written Vietnamese source found — inferred from casual/party play):* Some tables forbid self-protection (*không được tự bảo vệ*) to weaken the village, or relax the consecutive-night restriction (*được bảo vệ 2 đêm liên tiếp*) in beginner games.
- **Prevalence & sources:** **Low** as overrides (almost all Vietnamese groups already follow the app's default). No written VN source found advocating either override; included because the app currently enforces the constraint strictly in code and cheap toggles are easy to offer.
- **What the app currently does:**
  - `src/shared/roles.ts:114` & `src/shared/engine.ts:683-693`: Allows self-protect; rejects `ward.id === state.lastProtectedId` at line 688.
- **Suggested setting:**
  - **EN:**
    - `Defender may protect self` → `On` | `Off`
    - `Defender may protect same player twice in a row` → `Off` | `On`
  - **VI:**
    - `Bảo Vệ được tự bảo vệ` → `Bật` | `Tắt`
    - `Bảo Vệ được bảo vệ 2 đêm liên tiếp` → `Tắt` | `Bật`
  - **Default:** `Self-protect: On`, `Consecutive: Off` (official & VN standard).
  - **Touches:** `defender`, `NIGHT` (`DEFENDER_PROTECT` in `engine.ts:683-693` + `GmConsole.tsx:956-968`).
  - **Engine impact:** `small`.

---

### 19. Bảo Vệ + Phù Thủy cứu trùng cùng 1 người → Chết ("Đồng cứu / Sốc thuốc")
- **Vietnamese name:** *Đồng cứu / Trùng cứu thành chết* / *Sốc thuốc* (Chinese *Langrensha* rule: *đồng thủ đồng cứu*).
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow & Standard VN:* If Defender protects the Wolf target, nobody is dying; even if Witch also heals the same target, the target **lives** ([thegioiboardgame.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHnMWQLs2KSchURFs7vo04QU756SzEbogm3w6o3lJFMgRTdFYLCvQcc7zscY5Uh9UVj4JY7mcs9W_AMLQs9szzSMwwJget4Zj5kIOYJEyWkY5J8Za4_z5fIFavopU-FLJaYe1EezAqSyaCkfdX9jnj6OaJHtWEE1_CdokfVxufADRtvTHbDB4NHlFeUgB-3Ssyd), [ludosgames.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHtbbrqXEmS_-txlrCl0NT1_L0ySaHb9SmWMCEZiGiT9jLT1gjr-tPnb8AmXUyXRCwUiJXEpknx6XkKyGJ9utTLDaUhK0wQBKrRPD0paCclorFQNhzmUgcaLxI2E7pGWGARSEOpiQYheYw_qevoxGEG)).
  - *House-rule variant:* In *Langrensha*-influenced Vietnamese clubs / voice rooms, the GM still tells the Witch who the Wolves targeted (without revealing the Defender's shield), and if both Defender and Witch save the same person on the same night, **the victim dies anyway** ("overdose" / *sốc thuốc* / *đồng cứu chết luôn*). Note: Our Vietnamese search summaries explicitly note this as a custom house rule rather than standard ([studocu.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEWXur9Byg2mZqExs3N74l6wEbOCUe_M956AnRBiNgdKj_l0MvpIz_w7AijP3_BH0nEBjxPhvM8q9Ld5MzBY_6I_mganzlZ6b6N__RAyLlyT20vXjGr5QpQo7_W4eriFr9sdZPS3SRrHqqw3r6m4zoYH2NeQndajwl97GL7JslK37_o9vgseHIO-3X4yn-PHDsenZ2UNSPnl9uDknxi0Aa7QzOm62OCEn3wIH5Uz2Ny1mK578Oro9KCFjlQV-opcJ7whXwCELcH5rVd4VSQbiHgjuxDs5hbdKGZ)); mainstream Vietnamese guides keep the target alive.
- **Prevalence & sources:** **Low–Moderate** (niche to *Langrensha* / Ma Sói Voice players; rare in casual Miller's Hollow).
- **What the app currently does:**
  - `src/shared/engine.ts:556-561` & `GmConsole.tsx:1027-1028, 1037`: Explicitly blocks `WITCH_TOGGLE_HEAL` when `defenderProtectedId === wolfTargetId`, telling the GM the Defender already saved the victim.
- **Suggested setting:**
  - **EN:** `Defender + Witch double-save kills victim` → `Off (victim lives)` | `On (double-save overdose)`
  - **VI:** `Bảo Vệ và Phù Thủy cứu trùng sẽ chết` → `Tắt (vẫn sống)` | `Bật (sốc thuốc chết)`
  - **Default:** `Off (victim lives)`.
  - **Touches:** `defender`, `witch`, `NIGHT` (`WITCH_TOGGLE_HEAL` in `engine.ts:556-561`, dawn resolve `engine.ts:806, 832-852`, `GmConsole.tsx:1024-1038`).
  - **Engine impact:** `small`.

---

### 20. Thợ Săn ghim mục tiêu ban đêm (Hunter Pre-Aims Target at Night)
- **Vietnamese name:** *Thợ Săn ghim người* / *Thợ Săn chọn sẵn mục tiêu ban đêm*.
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* Hunter sleeps all night and picks their target **immediately upon dying**.
  - *Vietnamese variant:* Some Vietnamese tables (especially *Ultimate Werewolf*-influenced groups) wake the Hunter during the night to **pin/mark a target in advance** (*ghim trước*); if killed overnight, the Hunter can only shoot the pinned player (or misses if they didn't pin).
- **Prevalence & sources:** **Low–Moderate** — documented as a known Vietnamese house rule on [thuthuatchoi.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQF129JPZHyVUJo5xvXSOCt1WhtOTB01XVHmGXrwTCip0syXs6E3_De__JP9zrr4LRtx4y0EXziWKpnCQmx8oAZrj8-j0HkT-P8fio7xrzPaqDsgRXILGFDK71cT9wdxNWOq_mQdcQOWXWi4lhOXKv2r1mPUJBp_s_k8h3arZ4g=) and [boardgameviet.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGdvoz6ALIXduqNZuKQ7hpnPbApe_ASZHmbYCuWttlUYVaphXPVDrcRPP2IEOeYZApylHy_5rRtYJTCu0fwHxPO9y4nVJwWYK9Eh4wMX7Rl4w00ADyl7wvEKJtuY_C9uyr3A4Dq7WrM2navV9HJCKF8oeBS_ymFjcm5ybsO).
- **What the app currently does:**
  - `src/shared/roles.ts:77-78`: `wakeOrder: 99`, `timing: 'On Death'`; Hunter is not in `NIGHT_1_ORDER` or `NIGHT_N_ORDER`.
  - `src/shared/engine.ts:251-253, 918-932`: Resolves interactively in `DAWN_RESOLVE`.
- **Suggested setting:**
  - **EN:** `Hunter pre-aims target at night` → `Off (picks on death)` | `On (pins at night)`
  - **VI:** `Thợ Săn ghim mục tiêu ban đêm` → `Tắt (chọn khi chết)` | `Bật (ghim từ đêm)`
  - **Default:** `Off`.
  - **Touches:** `hunter`, `NIGHT` (adds a night step + `hunterPinId` state) & `DAWN_RESOLVE`.
  - **Engine impact:** `medium` (new night queue step, new GM action, auto-fire on night death vs. live pick on day lynch).

---

### 21. Ma Sói tự nổ / Tự bạo ban ngày (Werewolf Daytime Self-Destruct)
- **Vietnamese name:** *Sói tự nổ* / *Sói tự bạo*.
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* Does not exist.
  - *Vietnamese variant:* Imported from Chinese *Langrensha* and *Ma Sói Voice* clubs — during `DAY_DEBATE` (before voting finishes), any living Werewolf may publicly reveal themselves and **self-destruct** (*tự nổ*): that wolf dies immediately, debate & voting are aborted, and the game jumps straight into the next Night (used to cut off a Seer's speech or save a packmate about to be lynched).
- **Prevalence & sources:** **Moderate** (very common in competitive/voice VN clubs, uncommon in casual card tables) — [youtube.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGMu3jxBDJCFZgalmfuuv-xDObeilYiFCjiIkE1-3kfySwVAGtd-n7Bw6NUtQfFBFFPL9pU6f4eSJxX4jZ-WLEmWQhhjY99yrGaNTFsROy2DkLOwemNIrMC0_wjHxd7kFGs), [scribd.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFG5EJUFrkATIwMm8RzMnB4QVKvB8hlXPiAzSAW8IOmHNcfm6KAawzQ2dmRpRa4eNGskOXgAaN3aIFr-bkGiT4sY-XcjvCBmACJ0-9iwXaw8qLUmbmYw_ipp4tp2lRqiuMU_uoGEtq4NyYxGHG63UZx8Zdl), [tinhte.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFfDYMSZqRkEJCKR-xY9HYXAgCEh315bjdjh9wa2jJAmtnQhbfrCGQzWJNugFFRv7FDJHM97vZf-8UqihAsi1DjFGzsXqM_CPx9HChcNsTrlu8TxJk8gzK6Y-4RXcP09OucU-qARATMEY_ZcaL2mA==).
- **What the app currently does:**
  - Not supported; `DAY_DEBATE` only transitions to night via `LYNCH_PLAYER`, `SCAPEGOAT_TIE`, or `SKIP_VOTE_TO_NIGHT` (`src/shared/engine.ts:972-1035`).
- **Suggested setting:**
  - **EN:** `Werewolves may self-destruct by day` → `Off` | `On`
  - **VI:** `Ma Sói được tự nổ ban ngày` → `Tắt` | `Bật`
  - **Default:** `Off`.
  - **Touches:** All `WOLF_ROLES` / `isWolf`, `DAY_DEBATE` (new GM action `WOLF_SELF_DESTRUCT`, eliminates the wolf, resolves Lover/Captain chains, cancels `judgeArmed`, jumps to Night).
  - **Engine impact:** `medium`.

---

### 22. Vật Tế Thần chỉ định người được bỏ phiếu ngày hôm sau (Scapegoat Chooses Next Day's Voters)
- **Vietnamese name:** *Vật Tế Thần chọn người bỏ phiếu ngày hôm sau*.
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow (New Moon) & Vietnamese New Moon guides:* When the Scapegoat dies on a tied vote, before leaving the game they **choose which players are allowed (or barred) to vote** on the following day ([world-of-board-games.com.sg](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGY2A-Qz-IJcFomp0hJoVbTeNOKQ5ply9z0I9eKWTpzTqH4C8oQH3oPS3dFMX0ngaeiCb-NmU-kjBRDbulP5PsUc3dG10LH_1rFKddpo_FBjFqd4FLLxCNN--YmL85Q-LczZh8YmM8fNoKA1eZBaSUqZiM=), [werewolf-app.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFMSqcAUH6HsMWXcGP_u6-vwPVAFkhn1dzTlFTwO7awcNM1xl34v4RpVgOsLGFG9HuJuxfPOG6YSbjXue6OiIMBTyR3sVCEaD4-XRDfV7DAA1iV7ufM8v29hxPLAay6OA==)).
  - *Simplified variant (current app):* Scapegoat simply dies on a tie with no follow-up voter restriction.
- **Prevalence & sources:** **Low–Moderate** (only when Scapegoat is played; worth noting as an official *New Moon* mechanic currently omitted).
- **What the app currently does:**
  - `src/shared/engine.ts:995-1002`: `SCAPEGOAT_TIE` only calls `eliminatePlayers` and `afterDayElimination`; no voter-restriction state exists.
- **Suggested setting:**
  - **EN:** `Scapegoat picks next day's voters` → `Off (simplified)` | `On (official New Moon)`
  - **VI:** `Vật Tế Thần chỉ định người bỏ phiếu ngày sau` → `Tắt` | `Bật (luật chuẩn)`
  - **Default:** `Off` (or `On` if upgrading Scapegoat to full official rules).
  - **Touches:** `scapegoat`, `DAWN_RESOLVE` (new resolution step), `DAY_DEBATE` (`VoteCounter` hand cap & visual badges for next round only).
  - **Engine impact:** `medium`.

---

### 23. Di ngôn / Trăn trối khi chết (Last Words)
- **Vietnamese name:** *Di ngôn* / *Trăn trối* (*chết treo cổ được trăn trối*, *chết đêm đầu có di ngôn*).
- **Official rule vs. Vietnamese variant:**
  - *Official Miller's Hollow:* Dead players are immediately silent; defense happens *before* the lynch vote, not after.
  - *Vietnamese variant:* Many Vietnamese tables allow brief **last words (*di ngôn / trăn trối*)** for players lynched by day (and in *Ma Sói Voice* / *Langrensha* rules, also for the Night 1 victim, while Night 2+ victims have no last words) ([studocu.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG4cnbnUv7fpELp8Ji78s1CPiDqTIVA_iBd7EYpJmtn1mEHnQjEOpql206Y3c5upqpz7zjH-8DrDUSO2tRPlW0Ja7p_L_bkwDsrWRpv6L6d6MfFMsH4Tw2zfvFg053tXs3h3i8ojJM1ckCM3y2kZt9HQzZCR265TECo4-_cRYqzk-ac-IKgyx2DbpKdHxqM-hgm1_ZOZBtcwCo1xKssIHreYgeMYEPkpvFHtuLBtS1nq0SdwoiO_zp15XZKQfNdqu0kNJVb), [wattpad.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGgNdvQxWzvCwU9fo2R7triksj1wD76JJcynFGGdI_mbFPoJctfe9xbcgzmU6EWKQpTSBJdVm47yY6Ro0q-1HaYV59Ucto7NWvZYZyqN2BKm5Bw62oyRcLFPntiHLN5bF-LxGvzMTfleyGgJ6NThaKejxxDglXUAjRorMAdMdXPPWQU5r0fUFee3kYrVaereGcMNqSoUpjI7_IrgKrYBs3YoN6S13QKRNgi8NSG6r8JW_2-tKDrK4TGnkBxM3CmKThMvBqhoElpiQ==), [boardgame.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQE6lDf51Y3vabNXdjHWPZqpI7wXqAvJXtfvQb07YKgopRs2PgZa0q9CyfXnmlZj3DKabJ53dfDVGEQvL-RPH51Nts_-cPZXP_8PgDdBobSs8iziVfvaafCRhlVzjxD6VOaxTtEvYkjpPOBmvceeXdbcEXckTpDkgglfoKjGQ0AdCwj2fxnH)).
- **Prevalence & sources:** **Common** socially, though mostly moderated verbally by the GM.
- **What the app currently does:**
  - `src/shared/engine.ts:991-992`: `LYNCH_PLAYER` immediately advances to `NIGHT` (unless a chain resolution triggers), leaving no dedicated pause for last words.
- **Suggested setting:**
  - **EN:** `Last words reminder` → `Off` | `Lynched players` | `Lynched + Night 1 victim`
  - **VI:** `Lời trăn trối (Di ngôn)` → `Tắt` | `Người bị treo cổ` | `Bị treo cổ + chết Đêm 1`
  - **Default:** `Off`.
  - **Touches:** GM UI reminder/copy in `GmConsole.tsx` (at `askLynch` and Day 1 dawn).
  - **Engine impact:** `small` (GM reminder only; `medium` only if adding a dedicated post-lynch phase/timer).

---

## Already Supported in the App (No New Engine Setting Needed)

For completeness, several common Vietnamese Ma Sói table conventions are **already built into the app**:
- **Quản Trò gọi ảo vai đã chết (*Dummy / Bluff calling*):** Already implemented — `buildNightQueue` (`src/shared/engine.ts:63-83`) keeps dead roles in the queue, `GmConsole.tsx:322-326, 771-775` prompts the GM to read the call aloud and pause, and the 8-second pacing timer (`GmConsole.tsx:292-311`) prevents timing tells.
- **Chơi không cần Trưởng Làng (*No Captain*):** Already supported via `SKIP_CAPTAIN` (`src/shared/engine.ts:430-435`, `GmConsole.tsx:1158-1163`).
- **Hòa phiếu: Vật Tế Thần / Không ai chết / Trưởng Làng chọn:** `VoteCounter.tsx:150-192` already exposes all three buttons to the GM on a tie (only missing revote helper + blank-vote skip wording in **#9**).

---

## Popular Non-Miller's-Hollow & Vietnam-Specific Roles (Reference List Only)

Vietnamese players frequently mix roles from *Ultimate Werewolf* (Bezier Games, sold widely by BoardGameVN), the made-in-Vietnam expansion *Lời Nguyền Trăng Máu* (Board Game Việt), and *Ma Sói Voice / Wolvesville* into their physical decks. Listed for future awareness (no design):

### From *Ultimate Werewolf* (very common in Vietnamese decks)
- **Bán Sói** (*Cursed* — starts as Villager; if bitten by Werewolves, survives and turns into a Werewolf; also sometimes conflated with *Lycan*, a Villager who scans as Werewolf to the Seer) ([boardgameviet.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQG18IPH7G3jbszPB3undmUJoHwchakgQNr3I0fMOmbZqDhuiAQ0Sm4qYK7cyTTghA-aAesu5SjWqZhVzkssDEHSa35qUc7oDBMnwTVmS7MpNn02mvqmBtSBHwq-fkc_RKjKeDSViatQgPxTWOBZTJxVpvXwsOVsLY315GZ4WB7gcUn9c6O0iHayW8wtBHtdriN6OeGOrMCzevpLpHD3C7g=)).
- **Sói Con** (*Wolf Cub* — Werewolf; if killed, the pack gets 2 kills the following night) ([scribd.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGhF7tF56GBkCEc_Vm-wwPZlx5VRKHRKdzGX-RSaeqfaeU3p86UfOpNeny0QJpTYrEEykYIoatX0nQKU0g9CKIzLmJ0_LQx2kmvVMDo1HzsY4AeZu0NE1xplPWo_ufpBOHOEDZljnMZeT5f)).
- **Kẻ Chán Đời / Thằng Ngố** (*Tanner / Fool* — Solo/3rd team; wins alone if lynched by the village; frequently confused with *Thằng Ngốc* / Village Idiot) ([fandom.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQF8HjMXTwTe81a4SJkmtyh16xmYqHnhSBjtxOh1p1PthVQ-M_PND1ZQC7-_7gyCkbignAqUE98Yeh_OCfqDrrEOOpC09Pj6aC2X9DqN5X5uVYpKipND_N8DQgaSA43BKf2zlWilfqhfiP-HlQ==)).
- **Kẻ Phản Bội / Gián Điệp** (*Minion / Traitor* — human on Werewolf team; knows the Wolves on Night 1, scans as Villager, doesn't hunt at night) ([studocu.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEeK88-WgcrVYIFY26V00tlxiztX_nDdxnciZDO8-Y13GM9sGUMt004hiMumQupIIKheiAHCa-3IS-eba_XeyR5S0AJ2OHkwO9PYRkdWvCQ1UPXSGLNMhIzyetF9jLXprq62I_oq40zsDC-rMBy01yMyjACdIJYPdzPZ39p4gIlZ-o4AOSjvvgBqvNv_0qM4nmc2P2rimW0MK9u09ew1VoDW0Me7gMrpWNGFEjZHpZ_dLAhFxCG3rPhBLR9ZJiqO49Dbw==)).
- **Pháp Sư Câm** (*Spellcaster* — Village; silences one player each night so they cannot speak the next day) ([scribd.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFKOD6ZGvWSgzGAL3VqPVRxi3jslaJJp5KqRS0tUKxzJqz7yR6xyAbbKQliyJko_u4a0ctLyYNR9KTLCOAqR2ISNVi1Rh2XPTNAFGMnKv3kl-JicBHE0NnQ92kzqLiAQ7B5Zhg6yWQ=)).
- **Phù Thủy Già** (*Old Hag* — Village; banishes one player from the village for the next day) & **Người Bệnh** (*Diseased* — Village; if eaten by Wolves, the pack cannot kill the next night) ([slideshare.net](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGgqEkXmKREOUh8pGckOFBJSdntkfd2GjsDMOTaEMFaZY8aqP8eC32dOLWfGVMEhYAyr50xkpeGFjsRWEksXrJSYeseSQhIUqlVmz3GfCsc6FPxQYgym8VvOlCVZfdMNgUR5BqsD3mKuik5rTVwetPa5KvTYtu8utvJwCj2AGkRsLKa7eteMJw=)).
- **Phù Sói / Sói Tiên Tri** (*Sorcerer / Wolf Seer* — Werewolf side; inspects nightly to find the Seer) ([scribd.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGiuJUEy85ohM1PepbbQS4w3r9iu6cse6T4rnXj04claFxBjMBBxr4pmmzRy2cxJz8KF6zg8jnAzDv4Qgg-s3nrsArMe10TejOVkpAHm8VwJ181dRU2_540vBbAoZjMajXad4Pg_ub_TmtvFHHdy6pJuqOfn5CfElWOaSC7OxjKEbLxykeGCo8M7J_1HAkMIAUQ89V1pZljrC3ItEmKIET2Ow==)).
- **Tiên Tri Tập Sự** (*Apprentice Seer* — replaces Seer if Seer dies) & **Tiên Tri Hào Quang** (*Aura Seer* — checks whether target has a special role rather than team) ([slideshare.net](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGY_PIsqYCroAzRZho95lDPuPN2yzIOq88d-m9rhm7ShEXX5_4aTZFzmNqTfk5eVcOCXa9feEMRjjTBtQYRlfZenFNfV_G00bDQiBLmrZs1wgavIcjr7aYNxjOcPAziupSN_yleatak1ep2LG97kk3TmzLlpFUlH7xmKwzC7N7RklNq02JidRg=)).
- **Hoàng Tử** (*Prince* — Village; survives first lynch by revealing card, keeps voting unlike Village Idiot) ([blogspot.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEXobIgwYvPxcH4jSD3gGHYXPfUrm9vPL_9xwpxd--ffrqNVPh9L4wbQ76vgP_Sq6oKfusL6Psb3Vv2gt8pRiZMmacjDqW3G8gIY1MjVqPGZ6MMDWN6ud69HAD3nZRBlav9VdRSJPKPBfXL_M1I)).

### Made-in-Vietnam Expansion (*Lời Nguyền Trăng Máu* — Board Game Việt)
- **Lá Lời Nguyền** (*20 Curse cards* triggered whenever a player dies, flipping game state) ([thuthuatchoi.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGn0h6AiCX9TsR5MQjmdj6IBMNYbJTi1XOwLH8R0XIwHuxwnQuD77xMt1GH03ckXkGvMa1R0x_SEB_ZVgFu9lbw3ctjyYZ0cK9cjiZ4gEZCac7mChs4m1cMgzyJsjzrkbpj-HL7bXSOk8Nas-ljz5oe9d45Y9eoY3Eg-ymQAZBFWE-GEKC19Nhurs4=), [boardgameviet.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGRkab0Q2-DZzlaXmpPNOdvaHEQ6hh9UXALJsrfiZIHk986DykK6zwH3T2dY51PKPjApJ5oT0kwkE6ASUasYmbGtgPXAuf_1c9XlwbnMfFlanIpgl4sKsZSaKL14ZTSrm7HAjw4JaeqSV8sgcTw0vkufcToAreYjsVruhn7SGBK9dULyYqAxtYY)).
- **Sói Băng** (*Ice Wolf* — freezes one player at night, blocking their power and protecting them from bites).
- **Cửu Mệnh Miêu** (*Nine-Lives Cat*), **Sói Lạc Trôi**, and **Hồn Ma** (*Ghost* — dead player continues influencing the game) ([thuthuatchoi.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHLJOvjkeFTs8MOaZpf7TPmfwZsQ7j9akHFcbaPO1-aFePF6PsLbUQOvGH0ytPOcc117i6hxuGz2UamMVqnjw0PUmFpNFbYHm1yr0Xvh7Z8vCnyRRh6DF1pgUYQsTSIcf5eG9eFiRlgNk67v0WoxWD5lb1MZ30HCRRtQ1lQpxp7Ihl1yKdHDiP7QXuW5lJ4LytwUlY3WGY=)).

### From *Ma Sói Voice / WePlay / Langrensha* (popular in Vietnamese online & voice clubs)
- **Vua Sói Trắng** (*White Wolf King* — Werewolf who may self-destruct during the day and drag one player down with them) ([tinhte.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFfDYMSZqRkEJCKR-xY9HYXAgCEh315bjdjh9wa2jJAmtnQhbfrCGQzWJNugFFRv7FDJHM97vZf-8UqihAsi1DjFGzsXqM_CPx9HChcNsTrlu8TxJk8gzK6Y-4RXcP09OucU-qARATMEY_ZcaL2mA==)).
- **Thầy Đồng** (*Medium* — communicates with or inspects dead players) ([ai-hay.vn](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGJzzYpqdVOzTsBN4c7zZHmG4RsPD57jKqK-vRvz3RE9dOSXQk2-hsEyz2--Q5mJkjhFZuaI-2MY0nNKEKlAALTFrUAOlIoR_Z7v_ZJ_xtGuRf45abeQpDeQUNko-RV54htUjdcy7T7mbFBkdSSvB_XbWBg46FStTs-2QbizYWf81foLT1XHg==)).
- **Cáo / Hồ Ly** (*Fox* — checks a group of 3 adjacent players for any Werewolf; often cited as a cleaner replacement for Little Girl) ([blogspot.com](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQH0mneub9E-vNjLA_Oa3-e11PrSnCwKtr_Vf3E7gbYowKqFjBjTbz6lwr5m2gPJSQAZa2ozUVxLu0RP_DX-SW7br3v8sNxtNKpWXH4OdyBpS0SqQb6B3sSyETGG8429vpu2p7t4cik1SK5xalg=)).
