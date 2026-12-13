import { isWolf, ROLES } from './roles';
import { msg } from './i18n';
import type { ProjectedRoomState, RoomState, SeatRequest } from './types';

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
  const isHostView = viewerId === state.hostId;
  const chainOrigin = state.chainOrigin ?? 'NIGHT';
  const peekedIds = state.peeked ?? [];
  const captainSettled = state.captainSettled ?? false;
  const powersLost = state.powersLost ?? false;
  const ravenMark = state.ravenMarkId ? (state.players.find((p) => p.id === state.ravenMarkId)?.name ?? null) : null;

  if (isHostView) {
    return {
      roomCode: state.roomCode,
      isHostView: true,
      phase: state.phase,
      round: state.round,
      chainOrigin,
      peekedIds,
      captainSettled,
      powersLost,
      ravenMark,
      deckConfig: state.deckConfig,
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

  // At the table only the dead card is turned over: how they died (poison, heartbreak) stays with the GM.
  const publicDawn = state.dawnDeadIds
    ? state.dawnDeadIds.flatMap((id) => {
        const p = state.players.find((x) => x.id === id);
        return p ? [`${p.name} (${ROLES[p.role].name})`] : [];
      })
    : state.dawnSummary.map((line) => line.split(' — ')[0]);

  const siblings =
    me && (me.role === 'sister' || me.role === 'brother') && state.phase !== 'LOBBY'
      ? nonHostPlayers.filter((p) => p.role === me.role && p.id !== me.id).map((p) => p.name)
      : [];

  const roleModel =
    me && me.role === 'wild_child' && state.wildChildModelId
      ? (nonHostPlayers.find((p) => p.id === state.wildChildModelId)?.name ?? null)
      : null;

  const loverPartner =
    me && me.loverId && state.phase !== 'LOBBY'
      ? (nonHostPlayers.find((p) => p.id === me.loverId)?.name ?? null)
      : null;

  return {
    roomCode: state.roomCode,
    isHostView: false,
    phase: state.phase,
    round: state.round,
    chainOrigin,
    peekedIds,
    captainSettled,
    powersLost,
    ravenMark,
    deckConfig: state.deckConfig,
    dawnSummary: publicDawn,
    dawnMsgs: (state.dawnMsgs ?? []).map((m) => msg('{name} ({role})', { name: m.p?.name ?? '', role: m.p?.role ?? '' })),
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
      siblings,
      roleModel,
      charmedNames: me?.charmed ? nonHostPlayers.filter((p) => p.charmed && p.id !== me.id).map((p) => p.name) : [],
      roster: nonHostPlayers.map((p) => ({
        id: p.id,
        name: p.name,
        alive: p.alive,
        isCaptain: p.isCaptain,
        connected: p.connected,
        isHost: p.isHost,
        // Never leak alive players' roles unless game is over
        revealedRole: !p.alive || p.revealed || state.phase === 'GAME_OVER' ? p.role : null,
        revealedLover: state.phase === 'GAME_OVER' && p.loverId !== null,
        revealedPack: state.phase === 'GAME_OVER' && isWolf(p),
      })),
      chronicle: state.phase === 'GAME_OVER' ? state.chronicle : [],
    },
  };
}
