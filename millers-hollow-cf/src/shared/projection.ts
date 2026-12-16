import { roomMode } from './engine';
import { isWolf } from './roles';
import { msg, roleName } from './i18n';
import { tableRule } from './tableRules';
import type { ProjectedRoomState, RoomState, SeatRequest } from './types';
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
    },
  };
}
