import type { RoleId, Team } from '../../shared/types';

/** Finished games, kept only on this device. */
export const HISTORY_KEY = 'mh_history';
const MAX_GAMES = 20;

export interface PastGame {
  /** Room, chronicle length and result: a rematch in the same room is a new entry. */
  id: string;
  roomCode: string;
  endedAt: number;
  title: string;
  team: Team;
  players: number;
  /** Absent when this device ran the game as GM. */
  myRole?: RoleId;
  won?: boolean;
}

export function readHistory(): PastGame[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
    return Array.isArray(raw) ? (raw as PastGame[]) : [];
  } catch {
    return [];
  }
}

export function recordGame(game: PastGame) {
  const games = readHistory();
  if (games.some((g) => g.id === game.id)) return;
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify([game, ...games].slice(0, MAX_GAMES)));
  } catch {
    // Storage full or blocked: history is a nicety, never a blocker.
  }
}

export function clearHistory() {
  localStorage.removeItem(HISTORY_KEY);
}
