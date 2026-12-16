import { eligibleVoterIds, voteCandidates } from './autopilot';
import { roomMode } from './engine';
import { isWolf } from './roles';
import { msg, roleName } from './i18n';
import { tableRule } from './tableRules';
import type {
  ActView,
  MyTurn,
  NightStep,
  Player,
  ProjectedRoomState,
  RoomState,
  SeatRequest,
  TableView,
} from './types';
import { activeScapegoatVoters } from './votes';

/**
 * Strictly filters RoomState per viewer so non-GM players NEVER receive
 * other alive players' secret roles, Witch potion flags, or pending night targets.
 */
/** Server-side facts that live outside RoomState; only ever sent to the host. */
export interface HostExtras {
  seatRequests: SeatRequest[];
  recoveryCode: string | null;
}

export function projectStateFor(
  state: RoomState,
  viewerId: string,
  hostExtras: HostExtras = { seatRequests: [], recoveryCode: null }
): ProjectedRoomState {
  const mode = roomMode(state);
  const isHostView = viewerId === state.hostId && (mode === 'GM' || state.phase === 'LOBBY');
  const chainOrigin = state.chainOrigin ?? 'NIGHT';
  const peekedIds = state.peeked ?? [];
  const captainSettled = state.captainSettled ?? false;
  const powersLost = state.powersLost ?? false;
  const ravenMark = state.ravenMarkId ? (state.players.find((p) => p.id === state.ravenMarkId)?.name ?? null) : null;
  const scapegoatVoters = activeScapegoatVoters(state);
  const tableRules = state.tableRules ?? {};
  const revealOnDeath = tableRule(state, 'revealOnDeath');
  const lastWordsRule = tableRule(state, 'lastWords');
  const activeLastWordsIds =
    lastWordsRule !== 'off' && state.phase !== 'LOBBY' && state.phase !== 'DEAL' && state.phase !== 'GAME_OVER'
      ? (state.lastWordsIds ?? [])
      : [];

  if (isHostView) {
    return {
      roomCode: state.roomCode,
      mode,
      isHostView: true,
      phase: state.phase,
      round: state.round,
      chainOrigin,
      peekedIds,
      captainSettled,
      powersLost,
      ravenMark,
      scapegoatVoters,
      deckConfig: state.deckConfig,
      tableRules,
      dawnSummary: state.dawnSummary,
      dawnMsgs: state.dawnMsgs ?? [],
      winner: state.winner,
      timer: state.timer,
      gmState: {
        players: state.players,
        spareCards: state.spareCards,
        nightQueue: state.nightQueue,
        nightStepIndex: state.nightStepIndex,
        witchPotions: state.witchPotions,
        pendingNight: state.pendingNight,
        pendingResolutions: state.pendingResolutions,
        lastProtectedId: state.lastProtectedId ?? null,
        elderWounded: state.elderWounded ?? false,
        wildChildModelId: state.wildChildModelId ?? null,
        infectUsed: state.infectUsed ?? false,
        judgeArmed: state.judgeArmed ?? false,
        judgeUsed: state.judgeUsed ?? false,
        hunterAimId: state.hunterAimId ?? null,
        lastWordsIds: activeLastWordsIds,
        chronicle: state.chronicle,
        undoDepth: state.undoDepth,
        seatRequests: hostExtras.seatRequests,
        recoveryCode: hostExtras.recoveryCode,
      },
    };
  }

  const me = state.players.find((p) => p.id === viewerId) || null;
  const nonHostPlayers = state.players.filter((p) => !p.isHost);

  const fellowWolves =
    me && isWolf(me) && state.phase !== 'LOBBY'
      ? nonHostPlayers.filter((p) => isWolf(p) && p.id !== me.id).map((p) => p.name)
      : [];

  // Players learn who died (and their card if revealOnDeath is on), never the cause (poison, heartbreak).
  const publicDawn = state.dawnDeadIds
    ? state.dawnDeadIds.flatMap((id) => {
        const p = state.players.find((x) => x.id === id);
        return p ? [revealOnDeath ? `${p.name} (${roleName(p.role, 'en')})` : p.name] : [];
      })
    : state.dawnSummary.map((line) =>
        revealOnDeath ? line.split(' — ')[0] : line.split(' — ')[0].replace(/ \([^)]*\)$/, '')
      );

  const siblings =
    me && (me.role === 'sister' || me.role === 'brother') && state.phase !== 'LOBBY'
      ? nonHostPlayers.filter((p) => p.role === me.role && p.id !== me.id).map((p) => p.name)
      : [];

  const roleModel =
    me && me.role === 'wild_child' && state.wildChildModelId
      ? (nonHostPlayers.find((p) => p.id === state.wildChildModelId)?.name ?? null)
      : null;

  const loverObj =
    me && me.loverId && state.phase !== 'LOBBY'
      ? (nonHostPlayers.find((p) => p.id === me.loverId) ?? null)
      : null;
  const loverPartner = loverObj?.name ?? null;
  const loverPartnerRole = loverObj && tableRule(state, 'loversSeeRoles') ? loverObj.role : null;

  const firstResolution = state.pendingResolutions[0];
  const myFinalShot = Boolean(
    me && state.phase === 'DAWN_RESOLVE' && firstResolution?.type === 'HUNTER_SHOT' && firstResolution.playerId === me.id
  );
  const myLastWords = Boolean(me && !me.alive && activeLastWordsIds.includes(me.id));
  const isNoGmActive = mode === 'NO_GM' && state.phase !== 'LOBBY';

  return {
    roomCode: state.roomCode,
    mode,
    isHostView: false,
    phase: state.phase,
    round: state.round,
    chainOrigin,
    peekedIds,
    captainSettled,
    powersLost,
    ravenMark,
    scapegoatVoters,
    deckConfig: state.deckConfig,
    tableRules,
    dawnSummary: publicDawn,
    dawnMsgs: (state.dawnMsgs ?? []).map((m) =>
      revealOnDeath && m.p?.role
        ? msg('{name} ({role})', { name: m.p?.name ?? '', role: m.p.role })
        : msg('{name}', { name: m.p?.name ?? '' })
    ),
    winner: state.winner,
    timer: state.timer,
    ...(isNoGmActive ? { table: buildTableView(state, activeLastWordsIds) } : {}),
    ...(isNoGmActive && viewerId === state.hostId
      ? { hostChores: { seatRequests: hostExtras.seatRequests, recoveryCode: hostExtras.recoveryCode } }
      : {}),
    playerView: {
      me: me
        ? {
            id: me.id,
            name: me.name,
            role: me.role,
            alive: me.alive,
            isCaptain: me.isCaptain,
            wolfSide: Boolean(me.wolfSide),
            charmed: Boolean(me.charmed),
          }
        : null,
      fellowWolves,
      loverPartner,
      loverPartnerRole,
      siblings,
      roleModel,
      charmedNames: me?.charmed ? nonHostPlayers.filter((p) => p.charmed && p.id !== me.id).map((p) => p.name) : [],
      myFinalShot,
      myLastWords,
      roster: nonHostPlayers.map((p) => ({
        id: p.id,
        name: p.name,
        alive: p.alive,
        isCaptain: p.isCaptain,
        connected: p.connected,
        isHost: p.isHost,
        // Cards stay face down unless revealOnDeath is on, the player is a spared Village Idiot, or the game is over.
        revealedRole: p.revealed || state.phase === 'GAME_OVER' || (revealOnDeath && !p.alive) ? p.role : null,
        revealedLover: state.phase === 'GAME_OVER' && p.loverId !== null,
        revealedPack: state.phase === 'GAME_OVER' && isWolf(p),
      })),
      chronicle: state.phase === 'GAME_OVER' ? state.chronicle : [],
      ...(isNoGmActive && me ? { myTurn: buildMyTurn(state, me, nonHostPlayers) } : {}),
      ...(isNoGmActive && me?.role === 'stuttering_judge' ? { judgeArmed: Boolean(state.judgeArmed) } : {}),
    },
  };
}

function nameOf(state: RoomState, id: string): string {
  return state.players.find((p) => p.id === id)?.name ?? '';
}

function buildTableView(state: RoomState, activeLastWordsIds: string[]): TableView {
  const auto = state.auto;
  const seq = auto?.seq ?? 0;
  const step = state.phase === 'NIGHT' ? (state.nightQueue[state.nightStepIndex] ?? null) : null;
  const vote = auto?.vote
    ? {
        kind: auto.vote.kind,
        cast: Object.keys(auto.vote.ballots).length,
        needed: eligibleVoterIds(state, auto.vote).length,
        candidateIds: voteCandidates(state, auto.vote),
      }
    : null;
  const lastVote = auto?.lastVote
    ? {
        kind: auto.lastVote.kind,
        ballots: Object.entries(auto.lastVote.ballots).map(([voterId, targetId]) => ({
          voter: nameOf(state, voterId),
          target: targetId === 'none' ? null : nameOf(state, targetId),
        })),
      }
    : null;
  const firstResolution = state.pendingResolutions[0];
  const resolving =
    state.phase === 'DAWN_RESOLVE' && firstResolution
      ? { type: firstResolution.type, name: nameOf(state, firstResolution.playerId) }
      : null;
  const lastWordsNames = activeLastWordsIds.flatMap((id) => {
    const p = state.players.find((x) => x.id === id);
    return p ? [p.name] : [];
  });
  return { seq, step, vote, lastVote, resolving, lastWordsNames };
}

function buildMyTurn(state: RoomState, me: Player, nonHostPlayers: Player[]): MyTurn | null {
  const auto = state.auto;
  const seq = auto?.seq ?? 0;

  if (state.phase === 'NIGHT') {
    const step = state.nightQueue[state.nightStepIndex] ?? null;
    const called = auto?.called ?? [];
    if (me.alive && step && called.includes(me.id)) {
      return {
        kind: 'act',
        seq,
        step,
        done: Boolean(auto?.done.includes(me.id)),
        view: buildActView(state, me, step, nonHostPlayers),
      };
    }
    return { kind: 'sleep', seq };
  }

  if (state.phase === 'DAY_DEBATE' && auto?.vote) {
    const vote = auto.vote;
    const rawCandidates = voteCandidates(state, vote);
    const filtered = vote.kind === 'lynch' ? rawCandidates.filter((id) => id !== me.id) : rawCandidates;
    return {
      kind: 'ballot',
      seq,
      vote: vote.kind,
      candidates: filtered.map((id) => ({ id, name: id === 'none' ? '' : nameOf(state, id) })),
      mine: vote.ballots[me.id] ?? null,
      canVote: eligibleVoterIds(state, vote).includes(me.id),
    };
  }

  const firstResolution = state.pendingResolutions[0];
  if (state.phase === 'DAWN_RESOLVE' && firstResolution?.playerId === me.id) {
    const living = nonHostPlayers.filter((p) => p.alive);
    const candidates = (
      firstResolution.type === 'SCAPEGOAT_VOTERS' ? living : living.filter((p) => p.id !== me.id)
    ).map((p) => ({ id: p.id, name: p.name }));
    return { kind: 'resolve', type: firstResolution.type, candidates };
  }

  return null;
}

function stepTargets(state: RoomState, me: Player, step: NightStep, living: Player[]): Player[] {
  switch (step) {
    case 'seer':
    case 'wild_child':
    case 'hunter':
      return living.filter((p) => p.id !== me.id);
    case 'cupid':
      return tableRule(state, 'cupidMayLinkSelf') ? living : living.filter((p) => p.id !== me.id);
    case 'defender':
      return tableRule(state, 'defenderMayProtectSelf') ? living : living.filter((p) => p.id !== me.id);
    case 'piper':
      return living.filter((p) => p.id !== me.id && !p.charmed);
    case 'werewolf':
      return tableRule(state, 'wolvesMayBitePackmate') ? living : living.filter((p) => !isWolf(p));
    case 'white_werewolf':
      return living.filter((p) => isWolf(p) && p.id !== me.id);
    case 'big_bad_wolf':
      return living.filter((p) => !isWolf(p));
    case 'witch':
    case 'raven':
      return living;
    default:
      return [];
  }
}

function stepChoice(state: RoomState, me: Player, step: NightStep): string | null {
  switch (step) {
    case 'seer':
      return state.pendingNight.seerCheckedId;
    case 'defender':
      return state.pendingNight.defenderProtectedId ?? null;
    case 'wild_child':
      return state.wildChildModelId ?? null;
    case 'hunter':
      return state.hunterAimId ?? null;
    case 'raven':
      return state.pendingNight.ravenTargetId ?? null;
    case 'big_bad_wolf':
      return state.pendingNight.bigBadTargetId ?? null;
    case 'white_werewolf':
      return state.pendingNight.whiteTargetId ?? null;
    case 'werewolf':
      return state.auto?.packPicks[me.id]?.targetId ?? null;
    default:
      return null;
  }
}

function buildActView(state: RoomState, me: Player, step: NightStep, nonHostPlayers: Player[]): ActView {
  const living = nonHostPlayers.filter((p) => p.alive);
  const view: ActView = {
    targets: stepTargets(state, me, step, living).map((p) => ({ id: p.id, name: p.name })),
    choice: stepChoice(state, me, step),
  };

  if (step === 'seer' && state.pendingNight.seerCheckedId) {
    const target = state.players.find((p) => p.id === state.pendingNight.seerCheckedId);
    if (target) {
      view.seerResult = {
        name: target.name,
        role: tableRule(state, 'seerSees') === 'team' ? null : target.role,
        wolf: isWolf(target),
      };
    }
  }

  if (step === 'witch') {
    const seeRule = tableRule(state, 'witchSeesVictim');
    const canSeeVictim = seeRule === 'always' || (seeRule === 'whileHeal' && !state.witchPotions.healUsed);
    const victim =
      canSeeVictim && state.pendingNight.wolfTargetId
        ? state.players.find((p) => p.id === state.pendingNight.wolfTargetId)
        : undefined;
    view.witch = {
      victimName: victim?.name ?? null,
      healLeft: !state.witchPotions.healUsed,
      poisonLeft: !state.witchPotions.poisonUsed,
      healed: state.pendingNight.witchHealed,
      poisonId: state.pendingNight.witchPoisonId,
    };
  }

  if (step === 'thief') {
    view.spares = state.spareCards;
  }

  if (step === 'cupid') {
    view.picks = state.pendingNight.cupidPicked;
  } else if (step === 'piper') {
    view.picks = state.pendingNight.piperPicks ?? [];
  }

  if (step === 'werewolf') {
    const called = state.auto?.called ?? [];
    const packPicks = state.auto?.packPicks ?? {};
    view.pack = {
      picks: called
        .filter((id) => id !== me.id)
        .map((id) => {
          const p = packPicks[id];
          const targetName = p?.targetId ? (state.players.find((x) => x.id === p.targetId)?.name ?? null) : null;
          return {
            wolf: nameOf(state, id),
            target: targetName,
            caught: Boolean(p?.caught),
          };
        }),
      canCatch: !(state.round === 1 && tableRule(state, 'littleGirlPeeksFromNight2')),
      canInfect: me.role === 'accursed_wolf_father' && !state.infectUsed,
    };
  }

  return view;
}
