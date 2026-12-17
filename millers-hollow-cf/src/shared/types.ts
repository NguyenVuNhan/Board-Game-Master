import type { Msg } from './i18n';
export type RoleId =
  | 'werewolf'
  | 'seer'
  | 'witch'
  | 'hunter'
  | 'cupid'
  | 'little_girl'
  | 'defender'
  | 'thief'
  | 'elder'
  | 'scapegoat'
  | 'village_idiot'
  | 'sister'
  | 'brother'
  | 'wolf_hound'
  | 'wild_child'
  | 'accursed_wolf_father'
  | 'big_bad_wolf'
  | 'white_werewolf'
  | 'raven'
  | 'stuttering_judge'
  | 'angel'
  | 'piper'
  | 'villager';

/** NOBODY: everyone died at once, so no side is left to claim the village. */
export type Team = 'VILLAGER' | 'WEREWOLF' | 'LOVERS' | 'NOBODY' | 'WHITE_WEREWOLF' | 'ANGEL' | 'PIPER';
/** A night step: a role's call, or the Lovers opening their eyes after Cupid on Night 1. */
export type NightStep = RoleId | 'lovers' | 'charmed';
/** DEAL: cards are out, every player peeks at theirs before the GM starts Night 1. */
export type Phase = 'LOBBY' | 'DEAL' | 'NIGHT' | 'DAWN_RESOLVE' | 'DAY_DEBATE' | 'GAME_OVER';
/** GM: classic host-as-Game-Master. NO_GM: host is dealt a card and the server runs the night. */
export type GameMode = 'GM' | 'NO_GM';

export interface Player {
  id: string;
  name: string;
  role: RoleId;
  alive: boolean;
  isCaptain: boolean;
  loverId: string | null;
  connected: boolean;
  isHost: boolean;
  /** A Village Idiot spared by the vote: card face up, still alive, no longer votes. */
  revealed?: boolean;
  /** Hunts with the pack whatever the card says: infected, a turned Wild Child, or a Wolf-Hound who chose the wolves. */
  wolfSide?: boolean;
  /** Charmed by the Piper. */
  charmed?: boolean;
}

export interface DeckConfig {
  werewolf: number;
  seer: boolean;
  witch: boolean;
  hunter: boolean;
  cupid: boolean;
  little_girl: boolean;
  /** Absent in rooms created before the Defender existed: treat as off. */
  defender?: boolean;
  thief: boolean;
  /** Expansion roles: absent in older rooms means off. */
  elder?: boolean;
  scapegoat?: boolean;
  village_idiot?: boolean;
  /** Adds two Sister cards. */
  two_sisters?: boolean;
  /** Adds three Brother cards. */
  three_brothers?: boolean;
  wolf_hound?: boolean;
  wild_child?: boolean;
  accursed_wolf_father?: boolean;
  big_bad_wolf?: boolean;
  white_werewolf?: boolean;
  raven?: boolean;
  stuttering_judge?: boolean;
  angel?: boolean;
  piper?: boolean;
}

/**
 * House rules the GM picks in the lobby. Every field is optional: absent means the
 * default in TABLE_RULE_DEFAULTS (src/shared/tableRules.ts), which is how the app
 * played before table rules existed. Read them with tableRule(state, key), never directly.
 */
export interface TableRules {
  // Hunter
  /** The Hunter may decline the final shot. */
  hunterMayHoldFire?: boolean;
  /** Which deaths give the Hunter a shot. */
  hunterShotWhen?: 'any' | 'notPoisoned' | 'lynchOnly';
  /** The Hunter wakes each night to pin a target; on death the pinned player is shot. */
  hunterPreAims?: boolean;
  // Seer
  /** What the Seer learns: the exact card, or only wolf / not wolf. */
  seerSees?: 'card' | 'team';
  // Witch
  witchSelfHeal?: 'any' | 'night1' | 'never';
  /** At most one potion per night (heal or poison). */
  witchOnePotionPerNight?: boolean;
  /** When the GM tells the Witch who the wolves attacked. */
  witchSeesVictim?: 'always' | 'whileHeal' | 'never';
  /** Witch heal may save a Little Girl caught peeking. */
  witchCanHealCaughtLittleGirl?: boolean;
  /** Defender shield + Witch heal on the same victim kills them. */
  doubleSaveKills?: boolean;
  // Deaths and cards
  /** Dead players' cards are shown to everyone. */
  revealOnDeath?: boolean;
  /** Remind the GM to give last words. */
  lastWords?: 'off' | 'lynched' | 'lynchedAndNight1';
  /** Which Elder death strips the village's powers. */
  elderPowerLoss?: 'byVillage' | 'anyDeath' | 'never';
  /** The Hunter keeps the shot after the village loses its powers. */
  elderSparesHunter?: boolean;
  // Votes and Captain
  /** On a tied vote (no living Scapegoat): nobody dies, the tied players face a revote, or the Captain decides. */
  tieVote?: 'nobody' | 'revote' | 'captain';
  /** The village may vote to eliminate nobody. */
  allowNoLynch?: boolean;
  captainVoteWeight?: 2 | 1.5 | 1;
  /** A dying Captain may tear up the badge instead of passing it on. */
  captainMayDestroyBadge?: boolean;
  /** A spared Village Idiot is followed by a revote the same day. */
  idiotSparedRevote?: boolean;
  /** The dying Scapegoat names who may vote the next day. */
  scapegoatPicksVoters?: boolean;
  // Werewolves
  /** Wolves win at once when they equal or outnumber everyone else. */
  wolvesAutoWinAtParity?: boolean;
  wolvesMayBitePackmate?: boolean;
  /** Night 1: the pack does not kill. */
  noWolfKillNight1?: boolean;
  /** A werewolf may reveal by day, die, and end the day at once. */
  wolfSelfDestruct?: boolean;
  /** An infected player keeps their original power. */
  infectedKeepsPower?: boolean;
  // Thief, Little Girl
  thiefMustTakeAnyWolf?: boolean;
  littleGirlPeeksFromNight2?: boolean;
  // Cupid, Lovers, Defender
  cupidMayLinkSelf?: boolean;
  loversSeeRoles?: boolean;
  /** Cupid also wins when a mixed couple wins. */
  cupidWinsWithMixedLovers?: boolean;
  defenderMayProtectSelf?: boolean;
  defenderMayRepeat?: boolean;
}

export interface PendingNightActions {
  cupidPicked: string[];
  seerCheckedId: string | null;
  wolfTargetId: string | null;
  littleGirlCaught: boolean;
  witchHealed: boolean;
  witchPoisonId: string | null;
  /** Who the Defender shields from the werewolves tonight. Absent in older saves. */
  defenderProtectedId?: string | null;
  /** The Accursed Wolf-Father turns tonight's victim into a Werewolf instead of killing them. */
  infect?: boolean;
  /** The Big Bad Wolf's second victim. */
  bigBadTargetId?: string | null;
  /** The Werewolf the White Werewolf turns on. */
  whiteTargetId?: string | null;
  /** The Raven's mark: two votes against that player tomorrow. */
  ravenTargetId?: string | null;
  /** Tonight's two Piper charms. */
  piperPicks?: string[];
}

export interface PendingResolution {
  type: 'HUNTER_SHOT' | 'CAPTAIN_SUCCESSION' | 'SCAPEGOAT_VOTERS';
  playerId: string;
}

export interface ChronicleEntry {
  round: number;
  phase: string;
  /** English, kept for tests and old saves. Clients render `msg` when present. */
  text: string;
  msg?: Msg;
}

export interface WinnerInfo {
  team: Team;
  title: string;
  reason: string;
  titleMsg?: Msg;
  reasonMsg?: Msg;
}

export interface TimerState {
  baseSeconds: number;
  autoDecrease: boolean;
  remainingSeconds: number;
  running: boolean;
  endsAtMs: number | null;
}

export interface AutoVote {
  kind: 'captain' | 'lynch' | 'captainTieBreak';
  ballots: Record<string, string>;
  revoteIds: string[] | null;
  /** Captain vote only: a second tie settles nobody. */
  round: 1 | 2;
}

export interface AutoState {
  /** Bumps on every night step and every vote opening; clients key their UI on it. */
  seq: number;
  stepStartedAt: number | null;
  /** Next time the server must act (grace end, bluff end, stall limit, debate end). */
  wakeAt: number | null;
  deadlineAt: number | null;
  /** Who was called when this step began. Frozen: the Thief's card changes mid-step. */
  called: string[];
  /** Called players who finished this step. */
  done: string[];
  /** Wolf pack picks this step, by wolf id. */
  packPicks: Record<string, { targetId: string | null; caught: boolean; infect?: boolean }>;
  vote: AutoVote | null;
  /** Shown after the count: voter id -> target id or 'none'. */
  lastVote: { kind: AutoVote['kind']; ballots: Record<string, string> } | null;
}

export type PlayerAction =
  | { type: 'NIGHT_DONE'; seq: number }                    // decoy tap, or "continue" for a step with nothing to choose
  | { type: 'NIGHT_ACT'; seq: number; action: GmAction }   // the called role's own engine action
  | { type: 'PACK_PICK'; seq: number; targetId: string | null; caught: boolean; infect?: boolean }
  | { type: 'BALLOT'; seq: number; targetId: string }      // a player id, or 'none'
  | { type: 'RESOLVE'; action: GmAction }
  | { type: 'JUDGE_SIGNAL' }
  | { type: 'SELF_DESTRUCT' };

export type HostTableAction = { type: 'OPEN_VOTE' } | { type: 'CLOSE_VOTE' };

export interface RoomState {
  roomCode: string;
  hostId: string | null;
  /** Absent in older rooms means 'GM'. */
  mode?: GameMode;
  auto?: AutoState;
  phase: Phase;
  round: number;
  players: Player[];
  deckConfig: DeckConfig;
  /** Optional house/table rules. Absent in older rooms = strict defaults. */
  tableRules?: TableRules;
  spareCards: RoleId[];
  nightQueue: NightStep[];
  nightStepIndex: number;
  witchPotions: { healUsed: boolean; poisonUsed: boolean };
  pendingNight: PendingNightActions;
  pendingResolutions: PendingResolution[];
  /** Where the current DAWN_RESOLVE chain began: a night death or a day vote. Absent in older saves = NIGHT. */
  chainOrigin?: 'NIGHT' | 'DAY';
  /** Players who have looked at their card during DEAL. Public: it reveals nothing about roles. */
  peeked?: string[];
  /** The Defender may not shield the same player two nights running. */
  lastProtectedId?: string | null;
  /** The village has held (or skipped) its Captain election this game. */
  captainSettled?: boolean;
  /** The Elder has already survived one Werewolf attack. */
  elderWounded?: boolean;
  /** The village killed its own Elder: every villager has lost their special powers. */
  powersLost?: boolean;
  /** The player the Wild Child chose on Night 1. */
  wildChildModelId?: string | null;
  /** The Accursed Wolf-Father infects once per game. */
  infectUsed?: boolean;
  /** Someone from the pack has died: the Big Bad Wolf no longer hunts alone. */
  packLost?: boolean;
  /** Today's Raven mark, announced at dawn. */
  ravenMarkId?: string | null;
  /** The Stuttering Judge has signalled: a second vote follows this one. */
  judgeArmed?: boolean;
  judgeUsed?: boolean;
  /** The Angel died in the first round and wins alone. */
  angelWon?: boolean;
  /** Living player ids the dying Scapegoat allowed to vote the next day. */
  scapegoatVoters?: string[] | null;
  /** Round on which scapegoatVoters applies (cleared once that day ends). */
  scapegoatVotersRound?: number | null;

  /** Who the Hunter pinned at night (hunterPreAims rule). */
  hunterAimId?: string | null;
  /** Dead players invited to give last words (lastWords rule). */
  lastWordsIds?: string[];
  /** GM wording, with causes. Players only learn who died and their card (see dawnDeadIds). */
  dawnSummary: string[];
  /** Same lines as dawnSummary, as Msgs with params { name, role, cause }. Absent in older saves. */
  dawnMsgs?: Msg[];
  /** Who died since nightfall, in order. Absent in older saves. */
  dawnDeadIds?: string[];
  winner: WinnerInfo | null;
  chronicle: ChronicleEntry[];
  undoDepth: number;
  timer: TimerState;
}

/** Anti-cheat projected state sent to non-GM players */
export interface ProjectedPlayer {
  id: string;
  name: string;
  alive: boolean;
  isCaptain: boolean;
  connected: boolean;
  isHost: boolean;
  revealedRole: RoleId | null;
  /** Only true once the game is over: who Cupid bound is part of the final story. */
  revealedLover: boolean;
  /** Only at the end: this player hunted with the pack, whatever their card. */
  revealedPack: boolean;
}

/** A device asking the GM for a seat after the deal (lost phone, new browser). */
export interface SeatRequest {
  requestId: string;
  name: string;
}

/** Public: what the table voice says and shows. Same for every viewer. */
export interface TableView {
  seq: number;
  step: NightStep | null;
  vote: { kind: AutoVote['kind']; cast: number; needed: number; candidateIds: string[] } | null;
  lastVote: { kind: AutoVote['kind']; ballots: Array<{ voter: string; target: string | null }> } | null;
  resolving: { type: PendingResolution['type']; name: string } | null;
  lastWordsNames: string[];
}

export interface ActView {
  targets: Array<{ id: string; name: string }>;
  choice: string | null;
  seerResult?: { name: string; role: RoleId | null; wolf: boolean };
  witch?: { victimName: string | null; healLeft: boolean; poisonLeft: boolean; healed: boolean; poisonId: string | null };
  spares?: RoleId[];
  picks?: string[];
  pack?: { picks: Array<{ wolf: string; target: string | null; caught: boolean }>; canCatch: boolean; canInfect: boolean };
}

export type MyTurn =
  | { kind: 'sleep'; seq: number }
  | { kind: 'act'; seq: number; step: NightStep; done: boolean; view: ActView }
  | { kind: 'ballot'; seq: number; vote: AutoVote['kind']; candidates: Array<{ id: string; name: string }>; mine: string | null; canVote: boolean }
  | { kind: 'resolve'; type: PendingResolution['type']; candidates: Array<{ id: string; name: string }> };

export interface ProjectedRoomState {
  roomCode: string;
  mode: GameMode;
  isHostView: boolean;
  phase: Phase;
  round: number;
  /** Public: everyone saw whether the chain came from the night or the vote. */
  chainOrigin: 'NIGHT' | 'DAY';
  /** Who has peeked at their card during DEAL (ids). */
  peekedIds: string[];
  captainSettled: boolean;
  /** Public: the whole table saw the Elder fall to the village. */
  powersLost: boolean;
  /** Public: the player the Raven marked last night. */
  ravenMark: string | null;
  /** Public: living player ids allowed to vote today after a Scapegoat tie, or null if unrestricted. */
  scapegoatVoters: string[] | null;
  deckConfig: DeckConfig;
  tableRules: TableRules;
  dawnSummary: string[];
  /** dawnSummary as Msgs: the GM's carry the cause, the players' only name and card. */
  dawnMsgs: Msg[];
  winner: WinnerInfo | null;
  timer: TimerState;
  /** NO_GM only, from DEAL on: public table state, identical for every viewer. */
  table?: TableView;
  /** NO_GM host only, from DEAL on: non-secret host chores. */
  hostChores?: { seatRequests: SeatRequest[]; recoveryCode: string | null };
  /** Present only for GM view (full authoritative data) */
  gmState?: {
    players: Player[];
    spareCards: RoleId[];
    nightQueue: NightStep[];
    nightStepIndex: number;
    witchPotions: { healUsed: boolean; poisonUsed: boolean };
    pendingNight: PendingNightActions;
    pendingResolutions: PendingResolution[];
    lastProtectedId: string | null;
    elderWounded: boolean;
    wildChildModelId: string | null;
    infectUsed: boolean;
    judgeArmed: boolean;
    judgeUsed: boolean;
    hunterAimId: string | null;
    lastWordsIds: string[];
    chronicle: ChronicleEntry[];
    undoDepth: number;
    seatRequests: SeatRequest[];
    /** Lets the GM take the host seat back from a new device if their phone dies. Host-only. */
    recoveryCode: string | null;
  };
  /** Present for Players (and also populated in GAME_OVER) */
  playerView?: {
    me: {
      id: string;
      name: string;
      role: RoleId;
      alive: boolean;
      isCaptain: boolean;
      /** Joined the pack without a Werewolf card. */
      wolfSide: boolean;
      charmed: boolean;
    } | null;
    fellowWolves: string[];
    loverPartner: string | null;
    /** The Lover partner's role, only populated when loversSeeRoles is enabled. */
    loverPartnerRole: RoleId | null;
    /** The other Sisters or Brothers, who know each other from Night 1. */
    siblings: string[];
    /** The Wild Child's chosen role model. */
    roleModel: string | null;
    /** Everyone charmed by the Piper, shown only to the charmed. */
    charmedNames: string[];
    /** True only for the dying Hunter whose final shot is the current pending resolution. */
    myFinalShot: boolean;
    /** True only for a newly dead player invited to give their last words. */
    myLastWords: boolean;
    roster: ProjectedPlayer[];
    chronicle: ChronicleEntry[];
    /** NO_GM only, from DEAL on: this player's current turn or sleep decoy. */
    myTurn?: MyTurn | null;
    /** NO_GM only, populated only when the viewer is the Stuttering Judge. */
    judgeArmed?: boolean;
  };
}

export type GmAction =
  | { type: 'CONFIGURE_DECK'; deckConfig: DeckConfig }
  | { type: 'SET_TABLE_RULES'; tableRules: TableRules }
  | { type: 'SET_MODE'; mode: GameMode }
  | { type: 'START_GAME' }
  | { type: 'BEGIN_NIGHT' }
  | { type: 'SKIP_CAPTAIN' }
  | { type: 'RESET_TO_LOBBY' }
  | { type: 'KICK_PLAYER'; playerId: string }
  | { type: 'THIEF_SWAP'; spareIndex: number }
  | { type: 'CUPID_TOGGLE'; playerId: string }
  | { type: 'SEER_INSPECT'; playerId: string }
  | { type: 'WOLF_TARGET'; playerId: string | null }
  | { type: 'TOGGLE_LITTLE_GIRL_CAUGHT' }
  | { type: 'WITCH_TOGGLE_HEAL' }
  | { type: 'WITCH_SET_POISON'; playerId: string | null }
  | { type: 'DEFENDER_PROTECT'; playerId: string }
  | { type: 'NEXT_NIGHT_STEP' }
  | { type: 'RESOLVE_CHAIN'; targetId: string }
  | { type: 'HUNTER_HOLD_FIRE' }
  | { type: 'CAPTAIN_DESTROY_BADGE' }

  | { type: 'HUNTER_AIM'; playerId: string | null }
  | { type: 'TOGGLE_CAPTAIN'; playerId: string }
  | { type: 'LYNCH_PLAYER'; playerId: string }
  | { type: 'SKIP_VOTE_TO_NIGHT'; reason?: 'tie' | 'skip' }
  | { type: 'WOLF_HOUND_CHOOSE'; wolf: boolean }
  | { type: 'WILD_CHILD_MODEL'; playerId: string }
  | { type: 'FATHER_TOGGLE_INFECT' }
  | { type: 'BIG_BAD_TARGET'; playerId: string | null }
  | { type: 'WHITE_WOLF_TARGET'; playerId: string | null }
  | { type: 'RAVEN_MARK'; playerId: string | null }
  | { type: 'PIPER_TOGGLE'; playerId: string }
  /** The Stuttering Judge gave their sign: the next vote is followed by another, the same day. */
  | { type: 'JUDGE_SIGNAL' }
  /** The vote tied and the Scapegoat takes the blame. */
  | { type: 'SCAPEGOAT_TIE' }
  /** After a Scapegoat tie, record which living players may vote tomorrow. */
  | { type: 'SCAPEGOAT_SET_VOTERS'; voterIds: string[] }
  /** Wolves now equal or outnumber everyone else: the GM may call the game for the pack. */
  | { type: 'DECLARE_WOLF_WIN' }
  /** A living Werewolf reveals and dies by day, cutting off the vote so night falls at once. */
  | { type: 'WOLF_SELF_DESTRUCT'; playerId: string };

export type ClientMsg =
  /** intent: 'create' hosts a fresh room, 'join' refuses to invent one from a mistyped code. */
  | { type: 'JOIN'; name: string; reconnectToken?: string; recoveryCode?: string; intent?: 'create' | 'join'; mode?: GameMode }
  /** A seated player looked at their card during DEAL. */
  | { type: 'PEEKED' }
  | { type: 'GM_ACTION'; action: GmAction }
  | { type: 'PLAYER_ACTION'; action: PlayerAction }
  | { type: 'HOST_TABLE'; action: HostTableAction }
  | { type: 'TIMER_CONTROL'; op: 'START' | 'PAUSE' | 'RESET' | 'SET_BASE'; seconds?: number }
  | { type: 'UNDO' }
  /** GM only: hand an offline player's seat to a waiting device, or turn the request down. */
  | { type: 'SEAT_ASSIGN'; requestId: string; playerId: string }
  | { type: 'SEAT_DENY'; requestId: string };

export type ServerMsg =
  | { type: 'SESSION'; playerId: string; reconnectToken: string; isHost: boolean }
  | { type: 'STATE'; state: ProjectedRoomState }
  | { type: 'ERROR'; code: string; message: string };
