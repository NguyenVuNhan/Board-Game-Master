import { fmt, msg, roleRef, type Msg } from './i18n';
import {
  computeDeckAndBalance,
  DEFAULT_DECK_CONFIG,
  isWolf,
  NIGHT_1_ORDER,
  NIGHT_N_ORDER,
  ROLES,
  VILLAGE_POWERS,
  WOLF_ROLES,
} from './roles';
import { tableRule } from './tableRules';
import type { GameMode, GmAction, NightStep, PendingNightActions, Player, RoleId, RoomState, TableRules } from './types';

/** Room mode: absent in older saves means classic GM mode. */
export function roomMode(state: Pick<RoomState, 'mode'>): GameMode {
  return state.mode ?? 'GM';
}

export function freshPendingNight(): PendingNightActions {
  return {
    cupidPicked: [],
    seerCheckedId: null,
    wolfTargetId: null,
    littleGirlCaught: false,
    witchHealed: false,
    witchPoisonId: null,
    defenderProtectedId: null,
  };
}

export function createInitialRoomState(roomCode: string): RoomState {
  return {
    roomCode,
    hostId: null,
    phase: 'LOBBY',
    round: 0,
    players: [],
    deckConfig: { ...DEFAULT_DECK_CONFIG },
    tableRules: {},
    spareCards: [],
    nightQueue: [],
    nightStepIndex: 0,
    witchPotions: { healUsed: false, poisonUsed: false },
    pendingNight: freshPendingNight(),
    pendingResolutions: [],
    dawnSummary: [],
    dawnMsgs: [],
    winner: null,
    chronicle: [],
    undoDepth: 0,
    timer: {
      baseSeconds: 240,
      autoDecrease: true,
      remainingSeconds: 240,
      running: false,
      endsAtMs: null,
    },
  };
}

export function fisherYates<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** False when an infected player lost their original power under table rules. */
export function hasOwnPower(
  state: Pick<RoomState, 'tableRules'>,
  player: Pick<Player, 'role' | 'wolfSide'>
): boolean {
  if (tableRule(state, 'infectedKeepsPower')) return true;
  return !(player.wolfSide && player.role !== 'wolf_hound' && player.role !== 'wild_child');
}

/** The village lost its powers (Elder), except the Hunter when elderSparesHunter. */
function roleLostPower(state: Pick<RoomState, 'powersLost' | 'tableRules'>, role: RoleId): boolean {
  if (!state.powersLost) return false;
  if (role === 'hunter' && tableRule(state, 'elderSparesHunter')) return false;
  return VILLAGE_POWERS.includes(role);
}

export function buildNightQueue(
  players: Player[],
  round: number,
  powersLost = false,
  packLost = false,
  tableRules?: TableRules
): NightStep[] {
  const order = round === 1 ? NIGHT_1_ORDER : NIGHT_N_ORDER;
  const ruleState = { tableRules };
  const presentRoles = new Set(players.filter((p) => hasOwnPower(ruleState, p)).map((p) => p.role));
  // The pack wakes as long as anyone hunts with it, whatever their card.
  if (players.some((p) => isWolf(p))) presentRoles.add('werewolf');
  const preAims = tableRule({ tableRules }, 'hunterPreAims');
  const queue: NightStep[] = [];
  for (const r of order) {
    if (!presentRoles.has(r)) continue;
    if (r === 'hunter') {
      if (!preAims) continue;
      if (!players.some((p) => !p.isHost && p.alive && p.role === 'hunter')) continue;
    }
    // Once the village has killed its Elder, its powers are gone and those roles are no longer called.
    if (roleLostPower({ powersLost, tableRules }, r)) continue;
    // The White Werewolf hunts alone only on even nights; the Big Bad Wolf only while the pack is whole.
    if (r === 'white_werewolf' && round % 2 !== 0) continue;
    if (r === 'big_bad_wolf' && (packLost || (round === 1 && tableRule(ruleState, 'noWolfKillNight1')))) continue;
    queue.push(r);
    // Right after Cupid, the two Lovers open their eyes to learn who they are bound to.
    if (r === 'cupid') queue.push('lovers');
    // After the Piper, everyone charmed opens their eyes to see who else is.
    if (r === 'piper') queue.push('charmed');
  }
  return queue;
}

/** A role acts at night only while someone holding it is alive; a dead role's call is a bluff. */
function roleAlive(state: RoomState, role: RoleId) {
  if (role === 'werewolf') return state.players.some((p) => !p.isHost && p.alive && isWolf(p));
  return state.players.some((p) => !p.isHost && p.alive && p.role === role && hasOwnPower(state, p));
}

function notTonight(state: RoomState, role: RoleId): string | null {
  if (state.phase !== 'NIGHT') return 'Not in Night phase.';
  if (role !== 'werewolf') {
    const aliveHolders = state.players.filter((p) => !p.isHost && p.alive && p.role === role);
    if (aliveHolders.length === 0) return `The ${ROLES[role].name} is dead and can no longer act.`;
    if (!aliveHolders.some((p) => hasOwnPower(state, p))) return `The ${ROLES[role].name} has lost their power.`;
  } else if (!roleAlive(state, role)) {
    return `The ${ROLES[role].name} is dead and can no longer act.`;
  }
  if (roleLostPower(state, role)) return `The ${ROLES[role].name} has lost their power.`;
  return null;
}

/** True once the pack can no longer be outvoted: living wolves equal or outnumber everyone else. */
export function wolvesHaveParity(state: Pick<RoomState, 'players'>) {
  const alive = state.players.filter((p) => p.alive && !p.isHost);
  // A living White Werewolf still plays for themself: the pack can't be handed the win yet.
  if (alive.some((p) => p.role === 'white_werewolf')) return false;
  const wolves = alive.filter((p) => isWolf(p)).length;
  return wolves > 0 && wolves >= alive.length - wolves;
}

/** True when a living, village-side Hunter still holds their power and can take a wolf with them. */
export function hunterCanStillShoot(
  state: Pick<RoomState, 'players' | 'tableRules' | 'powersLost'>
): boolean {
  if (roleLostPower(state, 'hunter')) return false;
  return state.players.some(
    (p) => !p.isHost && p.alive && p.role === 'hunter' && !isWolf(p) && hasOwnPower(state, p)
  );
}

/** True when the pack has parity and no living village-side Hunter can still shoot a wolf. */
export function parityIsDecided(
  state: Pick<RoomState, 'players' | 'tableRules' | 'powersLost'>
): boolean {
  return wolvesHaveParity(state) && !hunterCanStillShoot(state);
}

export function evaluateWinner(state: RoomState): RoomState['winner'] {
  const alive = state.players.filter((p) => p.alive);
  const wolves = alive.filter((p) => isWolf(p));
  const nonWolves = alive.filter((p) => !isWolf(p));

  if (state.angelWon) {
    const angel = state.players.find((p) => p.role === 'angel');
    return {
      team: 'ANGEL',
      title: 'The Angel Ascends',
      reason: `${angel?.name ?? 'The Angel'} fell in the very first round, exactly as they wished, and wins alone.`,
      titleMsg: msg('The Angel Ascends'),
      reasonMsg: angel
        ? msg('{name} fell in the very first round, exactly as they wished, and wins alone.', { name: angel.name })
        : msg('The Angel fell in the very first round, exactly as they wished, and wins alone.'),
    };
  }
  if (alive.length === 0) {
    return {
      team: 'NOBODY',
      title: 'Nobody Is Left in the Hollow',
      reason: 'The last villagers and the last Werewolves fell together. No side survives to claim the village.',
      titleMsg: msg('Nobody Is Left in the Hollow'),
      reasonMsg: msg(
        'The last villagers and the last Werewolves fell together. No side survives to claim the village.'
      ),
    };
  }
  const piper = alive.find((p) => p.role === 'piper' && hasOwnPower(state, p));
  if (piper && alive.length > 1 && alive.every((p) => p.id === piper.id || p.charmed)) {
    return {
      team: 'PIPER',
      title: 'The Piper Leads Them Away',
      reason: `Every soul left in Miller’s Hollow follows ${piper.name}’s tune.`,
      titleMsg: msg('The Piper Leads Them Away'),
      reasonMsg: msg('Every soul left in Miller’s Hollow follows {name}’s tune.', { name: piper.name }),
    };
  }
  // 1. Mixed-team Lovers take precedence if only 2 remain and are linked (or 3 with Cupid when enabled)
  const cupidJoins = tableRule(state, 'cupidWinsWithMixedLovers');
  const aliveLovers = alive.filter((p) => p.loverId !== null && alive.some((o) => o.id === p.loverId));
  const mixedLoversAlive =
    aliveLovers.length === 2 &&
    aliveLovers[0].loverId === aliveLovers[1].id &&
    isWolf(aliveLovers[0]) !== isWolf(aliveLovers[1]);
  if (mixedLoversAlive && alive.length === 2) {
    const [a, b] = aliveLovers;
    const cupid = cupidJoins ? state.players.find((p) => !p.isHost && p.role === 'cupid' && !p.loverId) : undefined;
    if (cupid) {
      return {
        team: 'LOVERS',
        title: 'The Star-Crossed Lovers Prevail',
        reason: `${a.name} and ${b.name} outlasted both Village and Pack, and Cupid (${cupid.name}) wins with them.`,
        titleMsg: msg('The Star-Crossed Lovers Prevail'),
        reasonMsg: msg('{a} and {b} outlasted both Village and Pack, and Cupid ({cupid}) wins with them.', {
          a: a.name,
          b: b.name,
          cupid: cupid.name,
        }),
      };
    }
    return {
      team: 'LOVERS',
      title: 'The Star-Crossed Lovers Prevail',
      reason: `${a.name} and ${b.name} outlasted both Village and Pack.`,
      titleMsg: msg('The Star-Crossed Lovers Prevail'),
      reasonMsg: msg('{a} and {b} outlasted both Village and Pack.', { a: a.name, b: b.name }),
    };
  }
  if (cupidJoins && mixedLoversAlive && alive.length === 3) {
    const third = alive.find((p) => !p.loverId);
    if (third?.role === 'cupid') {
      const [a, b] = aliveLovers;
      return {
        team: 'LOVERS',
        title: 'The Star-Crossed Lovers Prevail',
        reason: `${a.name}, ${b.name}, and Cupid (${third.name}) outlasted both Village and Pack.`,
        titleMsg: msg('The Star-Crossed Lovers Prevail'),
        reasonMsg: msg('{a}, {b}, and Cupid ({cupid}) outlasted both Village and Pack.', {
          a: a.name,
          b: b.name,
          cupid: third.name,
        }),
      };
    }
  }
  const white = alive.find((p) => p.role === 'white_werewolf');
  if (white && alive.length === 1) {
    return {
      team: 'WHITE_WEREWOLF',
      title: 'The White Werewolf Stands Alone',
      reason: `${white.name} betrayed the pack and outlived everyone in Miller’s Hollow.`,
      titleMsg: msg('The White Werewolf Stands Alone'),
      reasonMsg: msg('{name} betrayed the pack and outlived everyone in Miller’s Hollow.', { name: white.name }),
    };
  }
  if (wolves.length === 0) {
    return {
      team: 'VILLAGER',
      title: 'The Village Survives',
      reason: 'All Werewolves have been banished from Miller’s Hollow.',
      titleMsg: msg('The Village Survives'),
      reasonMsg: msg('All Werewolves have been banished from Miller’s Hollow.'),
    };
  }
  // Only villagers gone, but the White Werewolf is still among the wolves: the betrayal plays out.
  if (nonWolves.length === 0 && white) return null;
  if (nonWolves.length === 0) {
    return {
      team: 'WEREWOLF',
      title: 'The Werewolves Claim the Hollow',
      reason: 'The last innocent villager has fallen beneath the moon.',
      titleMsg: msg('The Werewolves Claim the Hollow'),
      reasonMsg: msg('The last innocent villager has fallen beneath the moon.'),
    };
  }
  if (
    tableRule(state, 'wolvesAutoWinAtParity') &&
    state.pendingResolutions.length === 0 &&
    parityIsDecided(state)
  ) {
    return {
      team: 'WEREWOLF',
      title: 'The Werewolves Claim the Hollow',
      reason: 'The pack matched the village in number, and no vote could stop them.',
      titleMsg: msg('The Werewolves Claim the Hollow'),
      reasonMsg: msg('The pack matched the village in number, and no vote could stop them.'),
    };
  }
  return null;
}

function getPlayer(state: RoomState, id: string): Player | undefined {
  return state.players.find((p) => p.id === id);
}

/** byVillage: the vote, the Hunter's shot or the Witch's poison. Killing the Elder that way costs the village its powers. */
/** Writes a chronicle line: English text for tests and old clients, the Msg for each reader's language. */
function log(state: RoomState, phase: string, m: Msg) {
  state.chronicle.push({ round: state.round, phase, text: fmt(m, 'en'), msg: m });
}

export type DeathKind = 'wolf' | 'poison' | 'lynch' | 'heartbreak' | 'shot' | 'scapegoat' | 'other';
type Victim = { id: string; cause: Msg; kind: DeathKind; byVillage?: boolean };

function hunterAllowedByDeath(state: RoomState, kind: DeathKind): boolean {
  const when = tableRule(state, 'hunterShotWhen');
  if (when === 'any') return true;
  if (kind === 'heartbreak') return false;
  if (when === 'notPoisoned') return kind !== 'poison';
  return kind === 'lynch' || kind === 'scapegoat';
}

function eliminatePlayers(state: RoomState, initialVictims: Victim[]): Array<{ player: Player; cause: Msg }> {
  const newlyDead: Array<{ player: Player; cause: Msg }> = [];
  const queue: Victim[] = [...initialVictims];

  while (queue.length > 0) {
    const item = queue.shift()!;
    const p = getPlayer(state, item.id);
    if (!p || !p.alive) continue;
    p.alive = false;
    newlyDead.push({ player: p, cause: item.cause });
    // A chain set off by the vote still happens in daylight.
    const phase = state.phase === 'DAWN_RESOLVE' && state.chainOrigin === 'DAY' ? 'DAY' : state.phase;
    log(
      state,
      phase,
      msg('{name} ({role}) died — {cause}.', { name: p.name, role: roleRef(p.role), cause: item.cause })
    );

    if (isWolf(p)) state.packLost = true;
    if (p.role === 'angel' && state.round === 1 && hasOwnPower(state, p)) state.angelWon = true;

    if (p.id === state.wildChildModelId) {
      const child = state.players.find((c) => c.role === 'wild_child' && c.alive && !c.wolfSide);
      if (child) {
        child.wolfSide = true;
        log(
          state,
          state.chronicle.at(-1)?.phase ?? state.phase,
          msg("{name}'s role model was gone: the Wild Child joined the Werewolves.", { name: child.name })
        );
      }
    }

    const elderRule = tableRule(state, 'elderPowerLoss');
    if (
      p.role === 'elder' &&
      !state.powersLost &&
      hasOwnPower(state, p) &&
      (elderRule === 'anyDeath' || (elderRule === 'byVillage' && Boolean(item.byVillage)))
    ) {
      state.powersLost = true;
      log(
        state,
        state.chronicle.at(-1)?.phase ?? state.phase,
        item.byVillage
          ? msg('The village killed its own Elder. Every villager lost their special powers.')
          : msg('The Elder fell. Every villager lost their special powers.')
      );
    }

    if (p.loverId) {
      const partner = getPlayer(state, p.loverId);
      if (partner && partner.alive) {
        queue.push({ id: partner.id, cause: msg('heartbreak over {name}', { name: p.name }), kind: 'heartbreak' });
      }
    }
    if (p.role === 'hunter') {
      const pinned =
        tableRule(state, 'hunterPreAims') && state.hunterAimId ? getPlayer(state, state.hunterAimId) : undefined;
      delete state.hunterAimId;
      if (!roleLostPower(state, 'hunter') && hasOwnPower(state, p) && hunterAllowedByDeath(state, item.kind)) {
        if (pinned && pinned.alive && !queue.some((v) => v.id === pinned.id)) {
          queue.push({ id: pinned.id, cause: msg('shot by the Hunter'), byVillage: true, kind: 'shot' });
        } else {
          state.pendingResolutions.push({ type: 'HUNTER_SHOT', playerId: p.id });
        }
      }
    }
    if (p.isCaptain) {
      p.isCaptain = false;
      state.pendingResolutions.push({ type: 'CAPTAIN_SUCCESSION', playerId: p.id });
    }
  }
  return newlyDead;
}

function enterDayDebate(state: RoomState) {
  state.phase = 'DAY_DEBATE';
  const nextSecs = state.timer.autoDecrease
    ? Math.max(90, state.timer.baseSeconds - (state.round - 1) * 30)
    : state.timer.baseSeconds;
  state.timer.remainingSeconds = nextSecs;
  state.timer.running = false;
  state.timer.endsAtMs = null;
}

/** A vote is over: night falls, unless the Stuttering Judge signalled for a second vote today. */
function endOfVote(state: RoomState) {
  if (state.judgeArmed) {
    state.judgeArmed = false;
    state.judgeUsed = true;
    state.phase = 'DAY_DEBATE';
    state.timer.running = false;
    state.timer.endsAtMs = null;
    log(state, 'DAY', msg('The Stuttering Judge called for a second vote.'));
    return;
  }
  advanceToNextNight(state);
}

function advanceToNextNight(state: RoomState) {
  state.round += 1;
  if (state.scapegoatVotersRound != null && state.round > state.scapegoatVotersRound) {
    state.scapegoatVoters = null;
    state.scapegoatVotersRound = null;
  }
  state.phase = 'NIGHT';
  state.nightQueue = buildNightQueue(state.players, state.round, state.powersLost, state.packLost, state.tableRules);
  state.nightStepIndex = 0;
  state.pendingNight = freshPendingNight();
  if (state.hunterAimId && !getPlayer(state, state.hunterAimId)?.alive) {
    state.hunterAimId = null;
  }
  state.dawnSummary = [];
  state.dawnMsgs = [];
  state.dawnDeadIds = [];
  state.ravenMarkId = null;
  state.timer.running = false;
  state.timer.endsAtMs = null;
}

/** The Elder's first Werewolf wound is not fatal (a caught Little Girl is never the Elder). */
function elderShrugs(state: RoomState, victimId: string, littleGirlCaught: boolean) {
  const v = getPlayer(state, victimId);
  return Boolean(v && v.role === 'elder' && !state.elderWounded && !littleGirlCaught && hasOwnPower(state, v));
}

/** After a day elimination: settle the chain it set off, or end the game, or fall into night. */
function afterDayElimination(state: RoomState): RoomState {
  if (state.angelWon) {
    state.pendingResolutions = [];
    delete state.chainOrigin;
    delete state.lastWordsIds;
    state.winner = evaluateWinner(state);
    state.phase = 'GAME_OVER';
    return state;
  }
  if (state.pendingResolutions.length > 0) {
    state.phase = 'DAWN_RESOLVE';
    state.chainOrigin = 'DAY';
    return state;
  }
  const winner = evaluateWinner(state);
  if (winner) {
    delete state.lastWordsIds;
    state.winner = winner;
    state.phase = 'GAME_OVER';
    return state;
  }
  endOfVote(state);
  return state;
}

/** After one DAWN_RESOLVE step completes: end the game if decided, or resume day/night once the queue empties. */
function finishChainStep(state: RoomState) {
  if (state.angelWon) {
    state.pendingResolutions = [];
    delete state.chainOrigin;
    delete state.lastWordsIds;
    state.winner = evaluateWinner(state);
    state.phase = 'GAME_OVER';
    return;
  }
  if (
    state.pendingResolutions.length > 0 &&
    state.pendingResolutions.every((r) => r.type === 'SCAPEGOAT_VOTERS') &&
    evaluateWinner(state)
  ) {
    state.pendingResolutions = [];
  }
  if (state.pendingResolutions.length > 0) return;
  const fromVote = state.chainOrigin === 'DAY';
  const winner = evaluateWinner(state);
  if (winner) {
    delete state.lastWordsIds;
    state.winner = winner;
    state.phase = 'GAME_OVER';
  } else if (fromVote) {
    // The village already voted today: the chain closes the day.
    endOfVote(state);
  } else {
    enterDayDebate(state);
  }
  delete state.chainOrigin;
}

export function applyGmAction(
  prevState: RoomState,
  action: GmAction,
  rng: () => number = Math.random
): { nextState: RoomState; error?: string } {
  const state: RoomState = structuredClone(prevState);

  switch (action.type) {
    case 'CONFIGURE_DECK': {
      if (state.phase !== 'LOBBY') return { nextState: prevState, error: 'Deck can only be edited in Lobby.' };
      state.deckConfig = { ...action.deckConfig };
      return { nextState: state };
    }

    case 'SET_TABLE_RULES': {
      if (state.phase !== 'LOBBY') return { nextState: prevState, error: 'Table rules can only be edited in Lobby.' };
      state.tableRules = { ...action.tableRules };
      return { nextState: state };
    }

    case 'SET_MODE': {
      if (state.phase !== 'LOBBY') return { nextState: prevState, error: 'The mode can only be changed in the Lobby.' };
      state.mode = action.mode;
      state.players = state.players.map((p) =>
        p.id === state.hostId
          ? { ...p, isHost: action.mode === 'GM', alive: action.mode === 'NO_GM' }
          : p
      );
      return { nextState: state };
    }

    case 'KICK_PLAYER': {
      if (state.phase !== 'LOBBY') return { nextState: prevState, error: 'Cannot kick mid-game.' };
      if (action.playerId === state.hostId) return { nextState: prevState, error: 'Cannot kick the Game Master.' };
      state.players = state.players.filter((p) => p.id !== action.playerId);
      return { nextState: state };
    }

    case 'START_GAME': {
      // Non-host players receive roles; GM controls the game
      const activePlayers = state.players.filter((p) => !p.isHost);
      if (activePlayers.length < 4) {
        return {
          nextState: prevState,
          error:
            roomMode(state) === 'NO_GM'
              ? 'Need at least 4 players to deal roles.'
              : 'Need at least 4 players (plus GM) to deal roles.',
        };
      }
      const deck = computeDeckAndBalance(activePlayers.length, state.deckConfig);
      if (deck.overCapacity) {
        return { nextState: prevState, error: 'Too many special roles for current player count.' };
      }
      if (state.deckConfig.werewolf < 1) {
        return { nextState: prevState, error: 'Include at least 1 Werewolf.' };
      }

      const shuffled = fisherYates(deck.cards, rng);
      let idx = 0;
      state.players = state.players.map((p) => {
        if (p.isHost) {
          return {
            ...p,
            role: 'villager',
            alive: false,
            isCaptain: false,
            loverId: null,
            revealed: false,
            wolfSide: false,
            charmed: false,
          };
        }
        const assigned = shuffled[idx++];
        return {
          ...p,
          role: assigned,
          alive: true,
          isCaptain: false,
          loverId: null,
          revealed: false,
          wolfSide: false,
          charmed: false,
        };
      });
      state.spareCards = state.deckConfig.thief ? shuffled.slice(activePlayers.length) : [];
      state.round = 1;
      // Everyone looks at their card first; the GM opens Night 1 once the table is ready.
      state.phase = 'DEAL';
      state.peeked = [];
      delete state.lastProtectedId;
      delete state.elderWounded;
      delete state.powersLost;
      delete state.wildChildModelId;
      delete state.infectUsed;
      delete state.packLost;
      delete state.ravenMarkId;
      delete state.judgeArmed;
      delete state.judgeUsed;
      delete state.angelWon;
      delete state.scapegoatVoters;
      delete state.scapegoatVotersRound;
      delete state.hunterAimId;
      delete state.lastWordsIds;
      state.captainSettled = false;
      state.nightQueue = buildNightQueue(
        state.players.filter((p) => !p.isHost),
        1,
        false,
        false,
        state.tableRules
      );
      state.nightStepIndex = 0;
      state.witchPotions = { healUsed: false, poisonUsed: false };
      state.pendingNight = freshPendingNight();
      state.pendingResolutions = [];
      delete state.chainOrigin;
      state.dawnSummary = [];
      state.dawnMsgs = [];
      state.dawnDeadIds = [];
      state.winner = null;
      // Also used to restart mid-game: a fresh deal must not inherit a running clock.
      state.timer.running = false;
      state.timer.endsAtMs = null;
      state.timer.remainingSeconds = state.timer.baseSeconds;
      state.chronicle = [];
      log(state, 'SETUP', msg('Roles dealt to {count} players.', { count: activePlayers.length }));
      return { nextState: state };
    }

    case 'BEGIN_NIGHT': {
      if (state.phase !== 'DEAL') return { nextState: prevState, error: 'The night has already begun.' };
      state.phase = 'NIGHT';
      delete state.peeked;
      return { nextState: state };
    }

    case 'SKIP_CAPTAIN': {
      if (state.phase !== 'DAY_DEBATE') return { nextState: prevState, error: 'Not in Day phase.' };
      state.captainSettled = true;
      log(state, 'DAY', msg('The village chose not to elect a Captain.'));
      return { nextState: state };
    }

    case 'RESET_TO_LOBBY': {
      state.phase = 'LOBBY';
      state.round = 0;
      state.players = state.players.map((p) => ({
        ...p,
        role: 'villager',
        alive: p.isHost ? roomMode(state) === 'NO_GM' : true,
        isCaptain: false,
        loverId: null,
        revealed: false,
        wolfSide: false,
        charmed: false,
      }));
      delete state.elderWounded;
      delete state.powersLost;
      delete state.wildChildModelId;
      delete state.infectUsed;
      delete state.packLost;
      delete state.ravenMarkId;
      delete state.judgeArmed;
      delete state.judgeUsed;
      delete state.angelWon;
      delete state.scapegoatVoters;
      delete state.scapegoatVotersRound;
      delete state.hunterAimId;
      delete state.lastWordsIds;
      state.spareCards = [];
      state.nightQueue = [];
      state.nightStepIndex = 0;
      state.witchPotions = { healUsed: false, poisonUsed: false };
      state.pendingNight = freshPendingNight();
      state.pendingResolutions = [];
      delete state.chainOrigin;
      delete state.peeked;
      delete state.captainSettled;
      delete state.lastProtectedId;
      state.dawnSummary = [];
      state.dawnMsgs = [];
      delete state.dawnDeadIds;
      state.winner = null;
      state.timer.running = false;
      state.timer.endsAtMs = null;
      state.timer.remainingSeconds = state.timer.baseSeconds;
      state.chronicle = [];
      return { nextState: state };
    }

    case 'THIEF_SWAP': {
      if (state.phase !== 'NIGHT') return { nextState: prevState, error: 'Not in Night phase.' };
      const thief = state.players.find((p) => !p.isHost && p.role === 'thief');
      const chosen = state.spareCards[action.spareIndex];
      if (!thief || !chosen) return { nextState: prevState, error: 'Invalid Thief swap.' };
      if (
        tableRule(state, 'thiefMustTakeAnyWolf') &&
        state.spareCards.some((c) => WOLF_ROLES.includes(c)) &&
        !WOLF_ROLES.includes(chosen)
      ) {
        return {
          nextState: prevState,
          error: 'A spare card is a Werewolf — the Thief must take a Werewolf.',
        };
      }
      thief.role = chosen;
      state.spareCards[action.spareIndex] = 'thief';
      log(state, 'NIGHT', msg('Thief ({name}) swapped into {role}.', { name: thief.name, role: roleRef(chosen) }));
      state.nightQueue = buildNightQueue(
        state.players.filter((p) => !p.isHost),
        1,
        state.powersLost,
        state.packLost,
        state.tableRules
      );
      return { nextState: state };
    }

    case 'CUPID_TOGGLE': {
      const blocked = notTonight(state, 'cupid');
      if (blocked) return { nextState: prevState, error: blocked };
      const target = getPlayer(state, action.playerId);
      if (!target || !target.alive || target.isHost) return { nextState: prevState, error: 'Pick a living player.' };
      if (!tableRule(state, 'cupidMayLinkSelf') && target.role === 'cupid') {
        return { nextState: prevState, error: 'Cupid cannot link themselves under these table rules.' };
      }
      const picked = state.pendingNight.cupidPicked;
      const existing = picked.indexOf(action.playerId);
      if (existing >= 0) picked.splice(existing, 1);
      else if (picked.length < 2) picked.push(action.playerId);

      state.players.forEach((p) => {
        p.loverId = null;
      });
      if (picked.length === 2) {
        const a = getPlayer(state, picked[0]);
        const b = getPlayer(state, picked[1]);
        if (a && b) {
          // The chronicle line is written once, when the GM moves past Cupid.
          a.loverId = b.id;
          b.loverId = a.id;
        }
      }
      return { nextState: state };
    }

    case 'SEER_INSPECT': {
      const blocked = notTonight(state, 'seer');
      if (blocked) return { nextState: prevState, error: blocked };
      const target = getPlayer(state, action.playerId);
      if (!target || !target.alive || target.isHost) return { nextState: prevState, error: 'Pick a living player.' };
      if (target.role === 'seer') return { nextState: prevState, error: 'The Seer already knows their own card.' };
      state.pendingNight.seerCheckedId = action.playerId;
      return { nextState: state };
    }

    case 'WOLF_TARGET': {
      const blocked = notTonight(state, 'werewolf');
      if (blocked) return { nextState: prevState, error: blocked };
      if (state.round === 1 && tableRule(state, 'noWolfKillNight1')) {
        return { nextState: prevState, error: 'No wolf kill on Night 1: the pack only meets tonight.' };
      }
      if (action.playerId === null) {
        state.pendingNight.wolfTargetId = null;
        state.pendingNight.littleGirlCaught = false;
        state.pendingNight.infect = false;
        state.pendingNight.witchHealed = false;
        return { nextState: state };
      }
      const prey = getPlayer(state, action.playerId);
      if (!prey || !prey.alive || prey.isHost) return { nextState: prevState, error: 'Pick a living player.' };
      if (isWolf(prey) && !tableRule(state, 'wolvesMayBitePackmate')) {
        return { nextState: prevState, error: 'The pack never hunts its own.' };
      }
      state.pendingNight.littleGirlCaught = false;
      state.pendingNight.infect = false;
      state.pendingNight.wolfTargetId = action.playerId;
      return { nextState: state };
    }

    case 'TOGGLE_LITTLE_GIRL_CAUGHT': {
      if (state.phase !== 'NIGHT') return { nextState: prevState, error: 'Not in Night phase.' };
      if (state.round === 1 && tableRule(state, 'littleGirlPeeksFromNight2')) {
        return { nextState: prevState, error: 'The Little Girl cannot peek on Night 1.' };
      }
      const lg = state.players.find((p) => !p.isHost && p.alive && p.role === 'little_girl' && hasOwnPower(state, p));
      if (!lg) return { nextState: prevState, error: 'Little Girl is not alive.' };
      state.pendingNight.littleGirlCaught = !state.pendingNight.littleGirlCaught;
      state.pendingNight.infect = false;
      state.pendingNight.wolfTargetId = state.pendingNight.littleGirlCaught ? lg.id : null;
      return { nextState: state };
    }

    case 'WITCH_TOGGLE_HEAL': {
      const blocked = notTonight(state, 'witch');
      if (blocked) return { nextState: prevState, error: blocked };
      if (state.pendingNight.infect) {
        return { nextState: prevState, error: 'Nobody to heal: the victim is being infected, not killed.' };
      }
      if (state.witchPotions.healUsed) return { nextState: prevState, error: 'Heal potion already used.' };
      if (!state.pendingNight.wolfTargetId) return { nextState: prevState, error: 'No werewolf target to heal.' };
      if (
        !tableRule(state, 'doubleSaveKills') &&
        state.pendingNight.defenderProtectedId === state.pendingNight.wolfTargetId &&
        !state.pendingNight.littleGirlCaught
      ) {
        return { nextState: prevState, error: 'Nobody to heal: the Defender already protected the victim.' };
      }
      if (!state.pendingNight.witchHealed) {
        if (state.pendingNight.littleGirlCaught && !tableRule(state, 'witchCanHealCaughtLittleGirl')) {
          return { nextState: prevState, error: 'The Witch cannot save a Little Girl caught peeking.' };
        }
        const victim = getPlayer(state, state.pendingNight.wolfTargetId);
        const selfHeal = tableRule(state, 'witchSelfHeal');
        if (victim?.role === 'witch' && (selfHeal === 'never' || (selfHeal === 'night1' && state.round !== 1))) {
          return {
            nextState: prevState,
            error:
              selfHeal === 'night1'
                ? 'The Witch can only heal herself on Night 1.'
                : 'The Witch cannot heal herself.',
          };
        }
        if (tableRule(state, 'witchOnePotionPerNight') && state.pendingNight.witchPoisonId) {
          return { nextState: prevState, error: 'The Witch can only use one potion per night.' };
        }
      }
      state.pendingNight.witchHealed = !state.pendingNight.witchHealed;
      return { nextState: state };
    }

    case 'WITCH_SET_POISON': {
      if (action.playerId !== null) {
        const blocked = notTonight(state, 'witch');
        if (blocked) return { nextState: prevState, error: blocked };
        const target = getPlayer(state, action.playerId);
        if (!target || !target.alive || target.isHost) return { nextState: prevState, error: 'Pick a living player.' };
      }
      if (state.witchPotions.poisonUsed && action.playerId !== null) {
        return { nextState: prevState, error: 'Poison potion already used.' };
      }
      if (action.playerId !== null && tableRule(state, 'witchOnePotionPerNight') && state.pendingNight.witchHealed) {
        return { nextState: prevState, error: 'The Witch can only use one potion per night.' };
      }
      state.pendingNight.witchPoisonId = action.playerId;
      return { nextState: state };
    }

    case 'WOLF_HOUND_CHOOSE': {
      const blocked = notTonight(state, 'wolf_hound');
      if (blocked) return { nextState: prevState, error: blocked };
      const hound = state.players.find((p) => !p.isHost && p.role === 'wolf_hound')!;
      hound.wolfSide = action.wolf;
      return { nextState: state };
    }

    case 'WILD_CHILD_MODEL': {
      const blocked = notTonight(state, 'wild_child');
      if (blocked) return { nextState: prevState, error: blocked };
      const model = getPlayer(state, action.playerId);
      if (!model || !model.alive || model.isHost) return { nextState: prevState, error: 'Pick a living player.' };
      if (model.role === 'wild_child')
        return { nextState: prevState, error: 'The Wild Child needs someone else to follow.' };
      state.wildChildModelId = model.id;
      return { nextState: state };
    }

    case 'FATHER_TOGGLE_INFECT': {
      const blocked = notTonight(state, 'accursed_wolf_father');
      if (blocked) return { nextState: prevState, error: blocked };
      if (state.infectUsed) return { nextState: prevState, error: 'The Wolf-Father has already infected someone.' };
      const pn = state.pendingNight;
      if (!pn.wolfTargetId || pn.littleGirlCaught) return { nextState: prevState, error: 'Choose the victim first.' };
      const victim = getPlayer(state, pn.wolfTargetId);
      if (victim && isWolf(victim)) return { nextState: prevState, error: 'That player is already in the pack.' };
      pn.infect = !pn.infect;
      if (pn.infect) pn.witchHealed = false;
      return { nextState: state };
    }

    case 'BIG_BAD_TARGET': {
      const blocked = notTonight(state, 'big_bad_wolf');
      if (blocked) return { nextState: prevState, error: blocked };
      if (state.round === 1 && tableRule(state, 'noWolfKillNight1')) {
        return { nextState: prevState, error: 'No wolf kill on Night 1: the pack only meets tonight.' };
      }
      if (state.packLost)
        return { nextState: prevState, error: 'A wolf has died: the Big Bad Wolf no longer hunts alone.' };
      if (action.playerId === null) {
        state.pendingNight.bigBadTargetId = null;
        return { nextState: state };
      }
      const prey = getPlayer(state, action.playerId);
      if (!prey || !prey.alive || prey.isHost || isWolf(prey))
        return { nextState: prevState, error: 'Pick a living villager.' };
      if (prey.id === state.pendingNight.wolfTargetId) {
        return { nextState: prevState, error: 'The pack already chose that player. Pick a second victim.' };
      }
      state.pendingNight.bigBadTargetId = prey.id;
      return { nextState: state };
    }

    case 'WHITE_WOLF_TARGET': {
      const blocked = notTonight(state, 'white_werewolf');
      if (blocked) return { nextState: prevState, error: blocked };
      if (state.round % 2 !== 0)
        return { nextState: prevState, error: 'The White Werewolf only hunts alone on even nights.' };
      if (action.playerId === null) {
        state.pendingNight.whiteTargetId = null;
        return { nextState: state };
      }
      const prey = getPlayer(state, action.playerId);
      if (!prey || !prey.alive || prey.isHost || !isWolf(prey) || prey.role === 'white_werewolf') {
        return { nextState: prevState, error: 'The White Werewolf can only turn on another Werewolf.' };
      }
      state.pendingNight.whiteTargetId = prey.id;
      return { nextState: state };
    }

    case 'RAVEN_MARK': {
      const blocked = notTonight(state, 'raven');
      if (blocked) return { nextState: prevState, error: blocked };
      if (action.playerId !== null) {
        const t = getPlayer(state, action.playerId);
        if (!t || !t.alive || t.isHost) return { nextState: prevState, error: 'Pick a living player.' };
      }
      state.pendingNight.ravenTargetId = action.playerId;
      return { nextState: state };
    }

    case 'PIPER_TOGGLE': {
      const blocked = notTonight(state, 'piper');
      if (blocked) return { nextState: prevState, error: blocked };
      const t = getPlayer(state, action.playerId);
      if (!t || !t.alive || t.isHost || t.role === 'piper' || t.charmed) {
        return { nextState: prevState, error: 'Pick a living player who is not charmed yet.' };
      }
      const picks = state.pendingNight.piperPicks ?? [];
      const i = picks.indexOf(t.id);
      if (i >= 0) picks.splice(i, 1);
      else if (picks.length < 2) picks.push(t.id);
      else return { nextState: prevState, error: 'The Piper charms two players a night.' };
      state.pendingNight.piperPicks = picks;
      return { nextState: state };
    }

    case 'JUDGE_SIGNAL': {
      if (state.phase !== 'DAY_DEBATE') return { nextState: prevState, error: 'Not in Day phase.' };
      const judge = state.players.find((p) => !p.isHost && p.alive && p.role === 'stuttering_judge');
      if (!judge) return { nextState: prevState, error: 'The Stuttering Judge is dead.' };
      if (state.judgeUsed) return { nextState: prevState, error: 'The Judge has already called a second vote.' };
      if (state.powersLost || !hasOwnPower(state, judge)) {
        return { nextState: prevState, error: 'The Judge has lost their power.' };
      }
      state.judgeArmed = !state.judgeArmed;
      return { nextState: state };
    }

    case 'DEFENDER_PROTECT': {
      const blocked = notTonight(state, 'defender');
      if (blocked) return { nextState: prevState, error: blocked };
      const ward = getPlayer(state, action.playerId);
      if (!ward || !ward.alive || ward.isHost) return { nextState: prevState, error: 'Pick a living player.' };
      if (!tableRule(state, 'defenderMayProtectSelf') && ward.role === 'defender') {
        return { nextState: prevState, error: 'The Defender cannot protect themselves under these table rules.' };
      }
      if (!tableRule(state, 'defenderMayRepeat') && ward.id === state.lastProtectedId) {
        return { nextState: prevState, error: `${ward.name} was protected last night. Pick someone else.` };
      }
      state.pendingNight.defenderProtectedId = action.playerId;
      return { nextState: state };
    }

    case 'HUNTER_AIM': {
      if (!tableRule(state, 'hunterPreAims')) {
        return { nextState: prevState, error: 'The Hunter does not aim at night under these table rules.' };
      }
      const blocked = notTonight(state, 'hunter');
      if (blocked) return { nextState: prevState, error: blocked };
      if (action.playerId === null) {
        if (!tableRule(state, 'hunterMayHoldFire')) {
          return { nextState: prevState, error: 'The Hunter must shoot under these table rules.' };
        }
        state.hunterAimId = null;
        return { nextState: state };
      }
      const target = getPlayer(state, action.playerId);
      if (!target || !target.alive || target.isHost) return { nextState: prevState, error: 'Pick a living player.' };
      if (target.role === 'hunter') return { nextState: prevState, error: 'The Hunter cannot aim at themselves.' };
      state.hunterAimId = target.id;
      return { nextState: state };
    }

    case 'NEXT_NIGHT_STEP': {
      if (state.phase !== 'NIGHT') return { nextState: prevState, error: 'Not in Night phase.' };
      const currentRole = state.nightQueue[state.nightStepIndex];

      // Enforce Thief rule: if both spare cards are Werewolves, Thief must pick one
      if (currentRole === 'thief' && state.spareCards.length === 2 && state.spareCards.every((c) => c === 'werewolf')) {
        return {
          nextState: prevState,
          error: 'Both spare cards are Werewolves — Thief must swap into a Werewolf.',
        };
      }
      // With the only Werewolf card left among the spares, the game has no pack: the Thief takes it.
      if (
        currentRole === 'thief' &&
        roleAlive(state, 'thief') &&
        !roleAlive(state, 'werewolf') &&
        state.spareCards.includes('werewolf')
      ) {
        return {
          nextState: prevState,
          error: 'No Werewolf was dealt. The Thief must take the Werewolf card.',
        };
      }
      if (
        currentRole === 'thief' &&
        tableRule(state, 'thiefMustTakeAnyWolf') &&
        roleAlive(state, 'thief') &&
        state.spareCards.some((c) => WOLF_ROLES.includes(c))
      ) {
        return {
          nextState: prevState,
          error: 'A spare card is a Werewolf — the Thief must take a Werewolf.',
        };
      }

      delete state.lastWordsIds;

      if (currentRole === 'big_bad_wolf' && state.pendingNight.bigBadTargetId) {
        const prey = getPlayer(state, state.pendingNight.bigBadTargetId);
        if (prey) log(state, 'NIGHT', msg('The Big Bad Wolf chose {name} as a second victim.', { name: prey.name }));
      }
      if (currentRole === 'white_werewolf' && state.pendingNight.whiteTargetId) {
        const prey = getPlayer(state, state.pendingNight.whiteTargetId);
        if (prey) log(state, 'NIGHT', msg('The White Werewolf turned on {name}.', { name: prey.name }));
      }
      if (currentRole === 'piper') {
        const picked = (state.pendingNight.piperPicks ?? [])
          .map((id) => getPlayer(state, id))
          .filter(Boolean) as Player[];
        picked.forEach((p) => {
          p.charmed = true;
        });
        if (picked.length === 1) {
          log(state, 'NIGHT', msg('The Piper charmed {a}.', { a: picked[0].name }));
        } else if (picked.length >= 2) {
          log(state, 'NIGHT', msg('The Piper charmed {a} and {b}.', { a: picked[0].name, b: picked[1].name }));
        }
      }
      if (currentRole === 'raven' && state.pendingNight.ravenTargetId) {
        const t = getPlayer(state, state.pendingNight.ravenTargetId);
        if (t) log(state, 'NIGHT', msg('The Raven marked {name}.', { name: t.name }));
      }
      if (currentRole === 'wolf_hound') {
        const hound = state.players.find((p) => !p.isHost && p.role === 'wolf_hound');
        if (hound) {
          log(
            state,
            'NIGHT',
            hound.wolfSide
              ? msg('The Wolf-Hound ({name}) chose to run with the Werewolves.', { name: hound.name })
              : msg('The Wolf-Hound ({name}) chose to stay with the village.', { name: hound.name })
          );
        }
      }
      if (currentRole === 'wild_child' && state.wildChildModelId) {
        const child = state.players.find((p) => !p.isHost && p.role === 'wild_child');
        const model = getPlayer(state, state.wildChildModelId);
        if (child && model) {
          log(
            state,
            'NIGHT',
            msg('The Wild Child ({child}) chose {model} as a role model.', { child: child.name, model: model.name })
          );
        }
      }
      if (currentRole === 'cupid') {
        const [a, b] = state.pendingNight.cupidPicked.map((id) => getPlayer(state, id));
        if (a && b && !state.chronicle.some((e) => e.text.startsWith('Cupid bound '))) {
          log(state, 'NIGHT', msg('Cupid bound {a} and {b} as Lovers.', { a: a.name, b: b.name }));
        }
      }

      if (currentRole === 'seer' && state.pendingNight.seerCheckedId) {
        const target = getPlayer(state, state.pendingNight.seerCheckedId);
        if (target) {
          log(
            state,
            'NIGHT',
            tableRule(state, 'seerSees') === 'team'
              ? isWolf(target)
                ? msg('Seer inspected {name} (Werewolf).', { name: target.name })
                : msg('Seer inspected {name} (Not a werewolf).', { name: target.name })
              : msg('Seer inspected {name} ({role}).', { name: target.name, role: roleRef(target.role) })
          );
        }
      }
      if (currentRole === 'werewolf' && state.pendingNight.wolfTargetId) {
        const target = getPlayer(state, state.pendingNight.wolfTargetId);
        if (target) {
          log(
            state,
            'NIGHT',
            state.pendingNight.littleGirlCaught
              ? msg('Werewolves targeted {name} (caught Little Girl peeking).', { name: target.name })
              : msg('Werewolves targeted {name}.', { name: target.name })
          );
        }
      }
      if (currentRole === 'hunter' && state.hunterAimId) {
        const aimed = getPlayer(state, state.hunterAimId);
        if (aimed && aimed.alive) {
          log(state, 'NIGHT', msg('The Hunter aimed at {name}.', { name: aimed.name }));
        }
      }

      if (state.nightStepIndex + 1 < state.nightQueue.length) {
        state.nightStepIndex += 1;
        return { nextState: state };
      }

      // Resolve Dawn
      const victims: Victim[] = [];
      const pn = state.pendingNight;
      // The Defender's shield never covers a Little Girl caught peeking.
      const shielded = Boolean(pn.wolfTargetId) && pn.defenderProtectedId === pn.wolfTargetId && !pn.littleGirlCaught;
      const doubleSaved = shielded && pn.witchHealed && tableRule(state, 'doubleSaveKills');
      if (pn.defenderProtectedId) {
        const ward = getPlayer(state, pn.defenderProtectedId);
        if (ward) {
          log(
            state,
            'NIGHT',
            shielded && !doubleSaved
              ? msg("The Defender shielded {name}, and the Werewolves' attack failed.", { name: ward.name })
              : msg('The Defender protected {name}.', { name: ward.name })
          );
        }
      }
      // Remember tonight's choice: the Defender can't repeat it tomorrow (skipping clears it).
      state.lastProtectedId = pn.defenderProtectedId ?? null;
      if (pn.infect && pn.wolfTargetId && !shielded && !pn.littleGirlCaught) {
        state.infectUsed = true;
        const turned = getPlayer(state, pn.wolfTargetId);
        if (turned) {
          turned.wolfSide = true;
          log(
            state,
            'NIGHT',
            tableRule(state, 'infectedKeepsPower')
              ? msg('The Accursed Wolf-Father infected {name}, who now hunts with the pack.', { name: turned.name })
              : msg('The Accursed Wolf-Father infected {name}, who lost their power and joined the pack.', {
                  name: turned.name,
                })
          );
        }
      } else if (pn.witchHealed && pn.wolfTargetId) {
        state.witchPotions.healUsed = true;
        if (doubleSaved) {
          victims.push({
            id: pn.wolfTargetId,
            cause: msg('saved twice and could not survive it'),
            kind: 'wolf',
          });
        } else {
          const saved = getPlayer(state, pn.wolfTargetId);
          if (saved) {
            log(state, 'NIGHT', msg('Witch healed {name} from the Werewolves.', { name: saved.name }));
          }
        }
      } else if (pn.wolfTargetId && !shielded && elderShrugs(state, pn.wolfTargetId, pn.littleGirlCaught)) {
        state.elderWounded = true;
        log(
          state,
          'NIGHT',
          msg('The Werewolves attacked {name}, but the Elder survived the first wound.', {
            name: getPlayer(state, pn.wolfTargetId)!.name,
          })
        );
      } else if (pn.wolfTargetId && !shielded) {
        victims.push({
          id: pn.wolfTargetId,
          cause: pn.littleGirlCaught ? msg('caught peeking at the Werewolves') : msg('devoured by Werewolves'),
          kind: 'wolf',
        });
      }

      // The lone wolves' kills: the Defender's shield holds against them too.
      const lone: Array<{ id: string | null | undefined; cause: Msg; who: RoleId }> = [
        { id: pn.bigBadTargetId, cause: msg('devoured by the Big Bad Wolf'), who: 'big_bad_wolf' },
        { id: pn.whiteTargetId, cause: msg('torn apart by the White Werewolf'), who: 'white_werewolf' },
      ];
      for (const k of lone) {
        if (!k.id) continue;
        const prey = getPlayer(state, k.id);
        if (!prey) continue;
        if (pn.defenderProtectedId === k.id) {
          log(
            state,
            'NIGHT',
            msg("The Defender's shield turned the {who} away from {name}.", { who: roleRef(k.who), name: prey.name })
          );
        } else if (elderShrugs(state, k.id, false)) {
          state.elderWounded = true;
          log(
            state,
            'NIGHT',
            msg("{name}, the Elder, survived the {who}'s attack.", { name: prey.name, who: roleRef(k.who) })
          );
        } else {
          victims.push({ id: k.id, cause: k.cause, kind: 'wolf' });
        }
      }

      if (pn.witchPoisonId) {
        state.witchPotions.poisonUsed = true;
        victims.push({ id: pn.witchPoisonId, cause: msg('poisoned by the Witch'), byVillage: true, kind: 'poison' });
      }

      const dead = eliminatePlayers(state, victims);
      state.dawnMsgs = dead.map((d) =>
        msg('{name} ({role}) — {cause}', { name: d.player.name, role: roleRef(d.player.role), cause: d.cause })
      );
      state.dawnSummary = state.dawnMsgs.map((m) => fmt(m, 'en'));
      state.dawnDeadIds = dead.map((d) => d.player.id);
      if (state.round === 1 && tableRule(state, 'lastWords') === 'lynchedAndNight1' && dead.length > 0) {
        state.lastWordsIds = dead.map((d) => d.player.id);
      }
      // The Raven's mark is announced at dawn, but only on a living player.
      const marked = pn.ravenTargetId ? getPlayer(state, pn.ravenTargetId) : null;
      state.ravenMarkId = marked && marked.alive ? marked.id : null;

      if (state.angelWon) {
        state.pendingResolutions = [];
        delete state.chainOrigin;
        delete state.lastWordsIds;
        state.winner = evaluateWinner(state);
        state.phase = 'GAME_OVER';
        return { nextState: state };
      }
      if (state.pendingResolutions.length > 0) {
        state.phase = 'DAWN_RESOLVE';
        state.chainOrigin = 'NIGHT';
        return { nextState: state };
      }
      const winner = evaluateWinner(state);
      if (winner) {
        delete state.lastWordsIds;
        state.winner = winner;
        state.phase = 'GAME_OVER';
        return { nextState: state };
      }
      enterDayDebate(state);
      return { nextState: state };
    }

    case 'RESOLVE_CHAIN': {
      const head = state.pendingResolutions[0];
      if (!head) return { nextState: prevState, error: 'No pending chain resolution.' };
      if (head.type === 'SCAPEGOAT_VOTERS') {
        return { nextState: prevState, error: 'Choose who may vote tomorrow.' };
      }
      const target = getPlayer(state, action.targetId);
      if (!target || !target.alive) return { nextState: prevState, error: 'Target must be alive.' };
      const res = state.pendingResolutions.shift()!;
      const fromVote = state.chainOrigin === 'DAY';

      if (res.type === 'HUNTER_SHOT') {
        const dead = eliminatePlayers(state, [
          { id: target.id, cause: msg('shot by the Hunter'), byVillage: true, kind: 'shot' },
        ]);
        // After a vote the shot belongs to the day, not to "last night".
        if (!fromVote) {
          dead.forEach((d) => {
            const m = msg('{name} ({role}) — {cause}', {
              name: d.player.name,
              role: roleRef(d.player.role),
              cause: d.cause,
            });
            state.dawnSummary.push(fmt(m, 'en'));
            state.dawnMsgs = [...(state.dawnMsgs ?? []), m];
            state.dawnDeadIds = [...(state.dawnDeadIds ?? []), d.player.id];
          });
        }
      } else if (res.type === 'CAPTAIN_SUCCESSION') {
        state.players.forEach((p) => {
          p.isCaptain = false;
        });
        target.isCaptain = true;
        log(state, 'DAY', msg('{name} inherited the Captain badge.', { name: target.name }));
      }

      finishChainStep(state);
      return { nextState: state };
    }

    case 'HUNTER_HOLD_FIRE': {
      if (state.phase !== 'DAWN_RESOLVE' || state.pendingResolutions[0]?.type !== 'HUNTER_SHOT') {
        return { nextState: prevState, error: 'No pending Hunter shot.' };
      }
      if (!tableRule(state, 'hunterMayHoldFire')) {
        return { nextState: prevState, error: 'The Hunter must shoot under these table rules.' };
      }
      const res = state.pendingResolutions.shift()!;
      const hunter = getPlayer(state, res.playerId);
      const phase = state.chainOrigin === 'DAY' ? 'DAY' : state.phase;
      log(
        state,
        phase,
        hunter
          ? msg('{name} the Hunter held their fire.', { name: hunter.name })
          : msg('The Hunter held their fire.')
      );
      finishChainStep(state);
      return { nextState: state };
    }

    case 'CAPTAIN_DESTROY_BADGE': {
      if (state.phase !== 'DAWN_RESOLVE' || state.pendingResolutions[0]?.type !== 'CAPTAIN_SUCCESSION') {
        return { nextState: prevState, error: 'No pending Captain succession.' };
      }
      if (!tableRule(state, 'captainMayDestroyBadge')) {
        return { nextState: prevState, error: 'The Captain must name a successor under these table rules.' };
      }
      const res = state.pendingResolutions.shift()!;
      const captain = getPlayer(state, res.playerId);
      state.players.forEach((p) => {
        p.isCaptain = false;
      });
      state.captainSettled = true;
      const phase = state.chainOrigin === 'DAY' ? 'DAY' : state.phase;
      log(
        state,
        phase,
        captain
          ? msg('{name} tore up the Captain badge. The village plays on without a Captain.', { name: captain.name })
          : msg('The Captain badge was torn up. The village plays on without a Captain.')
      );
      finishChainStep(state);
      return { nextState: state };
    }

    case 'TOGGLE_CAPTAIN': {
      const target = getPlayer(state, action.playerId);
      if (!target || !target.alive) return { nextState: prevState, error: 'Captain must be alive.' };
      const was = target.isCaptain;
      state.players.forEach((p) => {
        p.isCaptain = false;
      });
      state.captainSettled = true;
      if (!was) {
        target.isCaptain = true;
        const weight = tableRule(state, 'captainVoteWeight');
        log(
          state,
          'DAY',
          weight === 2
            ? msg('{name} was elected Captain (2x vote).', { name: target.name })
            : weight === 1.5
              ? msg('{name} was elected Captain (1.5x vote).', { name: target.name })
              : msg('{name} was elected Captain (tie-breaker).', { name: target.name })
        );
      }
      return { nextState: state };
    }

    case 'LYNCH_PLAYER': {
      if (state.phase !== 'DAY_DEBATE') return { nextState: prevState, error: 'Not in Day phase.' };
      const condemned = getPlayer(state, action.playerId);
      if (!condemned || !condemned.alive || condemned.isHost) {
        return { nextState: prevState, error: 'Only a living player can be voted out.' };
      }
      // The Village Idiot is spared the first time: the card turns face up and they lose their vote.
      if (condemned.role === 'village_idiot' && !condemned.revealed && !state.powersLost && hasOwnPower(state, condemned)) {
        condemned.revealed = true;
        delete state.lastWordsIds;
        log(
          state,
          'DAY',
          msg('The village voted out {name}, but spared the Village Idiot. {name} can no longer vote.', {
            name: condemned.name,
          })
        );
        if (tableRule(state, 'idiotSparedRevote')) {
          state.phase = 'DAY_DEBATE';
          state.timer.running = false;
          state.timer.endsAtMs = null;
          log(state, 'DAY', msg('The village votes again today.'));
          return { nextState: state };
        }
        endOfVote(state);
        return { nextState: state };
      }
      eliminatePlayers(state, [
        { id: action.playerId, cause: msg('eliminated by Village Vote'), byVillage: true, kind: 'lynch' },
      ]);
      if (tableRule(state, 'lastWords') !== 'off') state.lastWordsIds = [action.playerId];
      else delete state.lastWordsIds;
      return { nextState: afterDayElimination(state) };
    }

    case 'SCAPEGOAT_TIE': {
      if (state.phase !== 'DAY_DEBATE') return { nextState: prevState, error: 'Not in Day phase.' };
      const goat = state.players.find((p) => !p.isHost && p.alive && p.role === 'scapegoat');
      if (!goat) return { nextState: prevState, error: 'There is no living Scapegoat.' };
      if (state.powersLost || !hasOwnPower(state, goat)) {
        return { nextState: prevState, error: 'The Scapegoat has lost their power.' };
      }
      eliminatePlayers(state, [
        { id: goat.id, cause: msg('blamed for the tied vote'), byVillage: true, kind: 'scapegoat' },
      ]);
      if (tableRule(state, 'lastWords') !== 'off') state.lastWordsIds = [goat.id];
      else delete state.lastWordsIds;
      if (
        tableRule(state, 'scapegoatPicksVoters') &&
        (state.pendingResolutions.some((r) => r.type === 'HUNTER_SHOT') || !evaluateWinner(state))
      ) {
        state.pendingResolutions.push({ type: 'SCAPEGOAT_VOTERS', playerId: goat.id });
      }
      return { nextState: afterDayElimination(state) };
    }

    case 'SCAPEGOAT_SET_VOTERS': {
      if (state.phase !== 'DAWN_RESOLVE' || state.pendingResolutions[0]?.type !== 'SCAPEGOAT_VOTERS') {
        return { nextState: prevState, error: 'No pending Scapegoat voter choice.' };
      }
      if (!tableRule(state, 'scapegoatPicksVoters')) {
        return { nextState: prevState, error: 'The Scapegoat does not pick voters under these table rules.' };
      }
      const uniqueIds = [...new Set(action.voterIds)];
      for (const id of uniqueIds) {
        const p = getPlayer(state, id);
        if (!p || !p.alive || p.isHost) {
          return { nextState: prevState, error: 'Pick living players who may vote tomorrow.' };
        }
      }
      const res = state.pendingResolutions.shift()!;
      const goat = getPlayer(state, res.playerId);
      state.scapegoatVoters = uniqueIds;
      state.scapegoatVotersRound = state.round + 1;
      const names = uniqueIds.map((id) => getPlayer(state, id)!.name).join(', ');
      log(
        state,
        'DAY',
        uniqueIds.length === 0
          ? goat
            ? msg('{name} the Scapegoat barred everyone from voting tomorrow.', { name: goat.name })
            : msg('The Scapegoat barred everyone from voting tomorrow.')
          : goat
            ? msg('{name} the Scapegoat allowed only {names} to vote tomorrow.', { name: goat.name, names })
            : msg('The Scapegoat allowed only {names} to vote tomorrow.', { names })
      );
      finishChainStep(state);
      return { nextState: state };
    }

    case 'DECLARE_WOLF_WIN': {
      const live = ['NIGHT', 'DAWN_RESOLVE', 'DAY_DEBATE'];
      if (!live.includes(state.phase)) return { nextState: prevState, error: 'No game in progress.' };
      if (!wolvesHaveParity(state)) {
        return { nextState: prevState, error: 'The village still outnumbers the Werewolves.' };
      }
      if (hunterCanStillShoot(state)) {
        return { nextState: prevState, error: 'The Hunter can still shoot, so the pack has not won yet.' };
      }
      state.pendingResolutions = [];
      delete state.chainOrigin;
      delete state.lastWordsIds;
      state.timer.running = false;
      state.timer.endsAtMs = null;
      log(
        state,
        state.phase,
        msg('The Werewolves now matched the villagers, and the Game Master called the game for the pack.')
      );
      state.winner = {
        team: 'WEREWOLF',
        title: 'The Werewolves Claim the Hollow',
        reason: 'The pack matched the village in number, and no vote could stop them.',
        titleMsg: msg('The Werewolves Claim the Hollow'),
        reasonMsg: msg('The pack matched the village in number, and no vote could stop them.'),
      };
      state.phase = 'GAME_OVER';
      return { nextState: state };
    }

    case 'SKIP_VOTE_TO_NIGHT': {
      if (state.phase !== 'DAY_DEBATE') return { nextState: prevState, error: 'Not in Day phase.' };
      delete state.lastWordsIds;
      const reason = action.reason ?? 'tie';
      if (reason === 'skip' && !tableRule(state, 'allowNoLynch')) {
        return { nextState: prevState, error: 'The village must eliminate someone unless the vote ties.' };
      }
      log(
        state,
        'DAY',
        reason === 'skip'
          ? msg('The village spared everyone — no one was eliminated.')
          : msg('Day vote ended in a tie — no one was eliminated.')
      );
      endOfVote(state);
      return { nextState: state };
    }

    case 'WOLF_SELF_DESTRUCT': {
      if (state.phase !== 'DAY_DEBATE') return { nextState: prevState, error: 'Not in Day phase.' };
      if (!tableRule(state, 'wolfSelfDestruct')) {
        return { nextState: prevState, error: 'Wolves cannot self-destruct under these table rules.' };
      }
      const wolf = getPlayer(state, action.playerId);
      if (!wolf || !wolf.alive || wolf.isHost) {
        return { nextState: prevState, error: 'Pick a living Werewolf.' };
      }
      if (!isWolf(wolf)) {
        return { nextState: prevState, error: 'Only a Werewolf can self-destruct.' };
      }
      wolf.revealed = true;
      state.judgeArmed = false;
      eliminatePlayers(state, [{ id: wolf.id, cause: msg('self-destructed by day'), kind: 'other' }]);
      return { nextState: afterDayElimination(state) };
    }
  }
}
