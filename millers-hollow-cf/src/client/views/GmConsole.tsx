import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Crosshair,
  Crown,
  Heart,
  Moon,
  Minus,
  Plus,
  Shuffle,
  Hourglass,
  Shield,
  Skull,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Timer,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  X,
  KeyRound,
  MoreHorizontal,
} from 'lucide-react';
import { hasOwnPower, parityIsDecided } from '../../shared/engine';
import { isWolf, ROLES, WOLF_ROLES } from '../../shared/roles';
import { tableRule } from '../../shared/tableRules';
import type { GmAction, NightStep, Player, ProjectedRoomState, RoleId, TableRules } from '../../shared/types';
import { GmRecoveryCode } from '../components/GmRecoveryCode';
import { VoteCounter } from '../components/VoteCounter';
import { useT } from '../lib/i18n';
import {
  canNarrate,
  hasRecordedVoice,
  hasVoiceFor,
  narrate,
  NARRATE_KEY,
  onVoicesChanged,
  preloadVoice,
  stopNarration,
  unlockAudio,
} from '../lib/narrator';
import { groupName, stepInfo, type RoleFn, type TFn } from '../lib/nightScript';

interface GmConsoleProps {
  state: ProjectedRoomState;
  displaySeconds: number;
  onGmAction: (action: GmAction) => void;
  onUndo: () => void;
  onTimerControl: (op: 'START' | 'PAUSE' | 'RESET' | 'SET_BASE', seconds?: number) => void;
  seatRequestCount: number;
}

/** An action everyone will see and Undo can't take back: the GM confirms it in the bottom bar. */
interface PendingConfirm {
  title: string;
  detail?: string;
  lines?: string[];
  warnings?: string[];
  confirmLabel: string;
  tone: 'crimson' | 'amber';
  action: GmAction;
}

function formatClock(totalSec: number) {
  const neg = totalSec < 0;
  const abs = Math.abs(totalSec);
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  return `${neg ? '\u2212' : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatShortClock(totalSec: number) {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const DEBATE_SECS_KEY = 'mh_debate_secs';
const DEFENSE_SECS_KEY = 'mh_defense_secs';

function readStoredSecs(key: string, fallback: number, min: number, max: number): number {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const n = Number(raw);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  } catch {
    return fallback;
  }
}

/** A card (or team verdict) the GM turns toward one player: the Seer's answer, or the Thief's two spares. */
interface ShownCard {
  heading: string;
  cards?: Array<{ role: RoleId; caption: string }>;
  verdict?: { label: string; wolf: boolean };
}

const PACING_KEY = 'mh_pacing';
const PACE_MS = 8000;

const chip = 'h-10 px-3 rounded-xl text-sm font-semibold border transition flex items-center justify-center gap-1.5';

/** "Dev is the Seer" / "Ben and Cleo are the Werewolves", so the GM knows whose eyes open. */
function wakeLine(holders: Player[], roleId: RoleId, t: TFn, role: RoleFn) {
  const names = holders.filter((p) => p.alive).map((p) => p.name);
  if (names.length === 0) return null;
  const list =
    names.length === 1
      ? names[0]
      : t('{head} and {last}', { head: names.slice(0, -1).join(', '), last: names[names.length - 1] });
  const group = groupName(roleId, t);
  if (names.length > 1 && group) {
    return t('{names} are the {role}.', { names: list, role: group });
  }
  if (roleId === 'cupid') {
    return t('{name} is {role}.', { name: list, role: role('cupid') });
  }
  return names.length > 1
    ? t('{names} are the {role}.', { names: list, role: role(roleId) })
    : t('{name} is the {role}.', { name: list, role: role(roleId) });
}

/** What dawn will announce if the GM confirms now, computed from the night's choices. */
function previewDawn(
  players: Player[],
  gm: NonNullable<ProjectedRoomState['gmState']>,
  round: number,
  powersLost: boolean,
  tableRules: TableRules,
  t: TFn,
  role: RoleFn
) {
  const pn = gm.pendingNight;
  const byId = new Map(players.map((p) => [p.id, p]));
  const lines: string[] = [];
  const dead = new Set<string>();
  const shotWhen = tableRule({ tableRules }, 'hunterShotWhen');
  const hunterPreAims = tableRule({ tableRules }, 'hunterPreAims');
  const elderSparesHunter = tableRule({ tableRules }, 'elderSparesHunter');
  const hunterMayHoldFire = tableRule({ tableRules }, 'hunterMayHoldFire');
  const hunterAllowed = (kind: 'wolf' | 'poison' | 'heartbreak' | 'shot') => {
    if (shotWhen === 'any') return true;
    if (kind === 'heartbreak') return false;
    if (shotWhen === 'notPoisoned') return kind !== 'poison';
    return false;
  };
  const kill = (id: string | null, cause: string, kind: 'wolf' | 'poison' | 'heartbreak' | 'shot') => {
    const p = id ? byId.get(id) : undefined;
    if (!p || !p.alive || dead.has(p.id)) return;
    dead.add(p.id);
    lines.push(t('{name} ({role}) dies: {cause}.', { name: p.name, role: role(p.role), cause }));
    if (p.loverId) kill(p.loverId, t('heartbreak over {name}', { name: p.name }), 'heartbreak');
    if (p.role === 'hunter' && (!powersLost || elderSparesHunter) && hunterAllowed(kind) && hasOwnPower({ tableRules }, p)) {
      const pinned = hunterPreAims && gm.hunterAimId ? byId.get(gm.hunterAimId) : undefined;
      if (pinned && pinned.alive && !dead.has(pinned.id) && pinned.id !== pn.witchPoisonId) {
        kill(pinned.id, t('shot by the Hunter'), 'shot');
      } else {
        lines.push(t('{name} then takes a final shot.', { name: p.name }));
      }
    }
    if (p.isCaptain) lines.push(t('{name} names a new Captain.', { name: p.name }));
  };
  const shielded = Boolean(pn.wolfTargetId) && pn.defenderProtectedId === pn.wolfTargetId && !pn.littleGirlCaught;
  if (shielded && pn.witchHealed && tableRule({ tableRules }, 'doubleSaveKills')) {
    kill(pn.wolfTargetId, t('saved twice and could not survive it'), 'wolf');
  } else if (shielded) {
    lines.push(
      t('{name} is protected by the Defender.', { name: byId.get(pn.wolfTargetId!)?.name ?? t('The victim') })
    );
  } else if (pn.wolfTargetId && pn.infect && !pn.littleGirlCaught) {
    lines.push(
      t('{name} is infected and secretly joins the pack.', { name: byId.get(pn.wolfTargetId)?.name ?? t('The victim') })
    );
  } else if (pn.wolfTargetId && pn.witchHealed) {
    lines.push(t('{name} is saved by the Witch.', { name: byId.get(pn.wolfTargetId)?.name ?? t('The victim') }));
  } else if (
    pn.wolfTargetId &&
    byId.get(pn.wolfTargetId)?.role === 'elder' &&
    !gm.elderWounded &&
    !pn.littleGirlCaught &&
    hasOwnPower({ tableRules }, byId.get(pn.wolfTargetId)!)
  ) {
    lines.push(
      t('{name} ({role}) survives the attack: the first wound is not fatal.', {
        name: byId.get(pn.wolfTargetId)?.name ?? '',
        role: role('elder'),
      })
    );
  } else if (pn.wolfTargetId) {
    kill(
      pn.wolfTargetId,
      pn.littleGirlCaught ? t('caught peeking at the Werewolves') : t('devoured by the Werewolves'),
      'wolf'
    );
  }
  for (const [id, cause] of [
    [pn.bigBadTargetId, t('devoured by the Big Bad Wolf')],
    [pn.whiteTargetId, t('torn apart by the White Werewolf')],
  ] as const) {
    if (!id) continue;
    if (pn.defenderProtectedId === id) {
      lines.push(t('{name} is protected by the Defender.', { name: byId.get(id)?.name ?? t('A victim') }));
    } else kill(id, cause, 'wolf');
  }
  kill(pn.witchPoisonId, t('poisoned by the Witch'), 'poison');
  if (lines.length === 0) lines.push(t('Nobody dies tonight.'));

  const alive = (roleId: RoleId) => players.some((p) => p.role === roleId && p.alive && hasOwnPower({ tableRules }, p));
  const warnings: string[] = [];
  if (round === 1 && gm.nightQueue.includes('cupid') && alive('cupid') && pn.cupidPicked.length < 2) {
    warnings.push(t('Cupid has not linked two Lovers.'));
  }
  if (gm.nightQueue.includes('seer') && alive('seer') && !pn.seerCheckedId) {
    warnings.push(t('The Seer has not inspected anyone.'));
  }
  if (gm.nightQueue.includes('defender') && alive('defender') && !pn.defenderProtectedId) {
    warnings.push(t('The Defender has not protected anyone.'));
  }
  if (
    !(round === 1 && tableRule({ tableRules }, 'noWolfKillNight1')) &&
    players.some((p) => p.alive && isWolf(p)) &&
    !pn.wolfTargetId
  )
    warnings.push(t('The Werewolves have not chosen a victim.'));
  if (
    gm.nightQueue.includes('hunter') &&
    alive('hunter') &&
    !hunterMayHoldFire &&
    !(gm.hunterAimId && byId.get(gm.hunterAimId)?.alive)
  ) {
    warnings.push(t('The Hunter has not pinned a target.'));
  }
  return { lines, warnings };
}

export function GmConsole({
  state,
  displaySeconds,
  onGmAction,
  onUndo,
  onTimerControl,
  seatRequestCount,
}: GmConsoleProps) {
  const { t, tm, role, lang } = useT();
  const nightOpener = t("Night falls on Miller's Hollow. Everyone, close your eyes.");
  const dawnOpener = t("The sun rises over Miller's Hollow. Everyone, open your eyes.");
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const [showRecovery, setShowRecovery] = useState(false);
  // Rarely used, destructive or setup-only tools live behind "More" so the phone toolbar stays one row.
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!moreOpen) return;
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !moreRef.current?.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [moreOpen]);
  // A new phase starts at the top: the GM's last tap was often low on the previous screen.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [state.phase]);
  const [shown, setShown] = useState<ShownCard | null>(null);
  const [scapegoatPicks, setScapegoatPicks] = useState<string[]>([]);
  const [narrating, setNarrating] = useState(() => canNarrate() && localStorage.getItem(NARRATE_KEY) === '1');
  const [hasVoice, setHasVoice] = useState<boolean | null>(() => hasVoiceFor(lang));
  useEffect(() => {
    setHasVoice(hasVoiceFor(lang));
    return onVoicesChanged(() => setHasVoice(hasVoiceFor(lang)));
  }, [lang]);
  useEffect(() => {
    if (narrating) preloadVoice(lang);
  }, [narrating, lang]);
  const [debateSecs, setDebateSecs] = useState(() => readStoredSecs(DEBATE_SECS_KEY, 240, 60, 900));
  const [defenseSecs, setDefenseSecs] = useState(() => readStoredSecs(DEFENSE_SECS_KEY, 60, 15, 300));
  const [timerSettingsOpen, setTimerSettingsOpen] = useState(false);
  const timerSettingsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!timerSettingsOpen) return;
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !timerSettingsRef.current?.contains(e.target as Node)) {
        setTimerSettingsOpen(false);
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [timerSettingsOpen]);
  useEffect(() => {
    try {
      localStorage.setItem(DEBATE_SECS_KEY, String(debateSecs));
    } catch {}
    onTimerControl('SET_BASE', debateSecs);
  }, [debateSecs, onTimerControl]);
  useEffect(() => {
    try {
      localStorage.setItem(DEFENSE_SECS_KEY, String(defenseSecs));
    } catch {}
  }, [defenseSecs]);
  const gm = state.gmState!;
  const tieVote = tableRule(state, 'tieVote');
  const allowNoLynch = tableRule(state, 'allowNoLynch');
  const captainVoteWeight = tableRule(state, 'captainVoteWeight');
  const captainMayDestroyBadge = tableRule(state, 'captainMayDestroyBadge');
  const idiotSparedRevote = tableRule(state, 'idiotSparedRevote');
  const pendingResType = state.phase === 'DAWN_RESOLVE' ? gm.pendingResolutions[0]?.type : undefined;
  useEffect(() => {
    if (pendingResType !== 'SCAPEGOAT_VOTERS') setScapegoatPicks([]);
  }, [pendingResType]);
  const currentNightRole: NightStep | null =
    state.phase === 'NIGHT' ? (gm.nightQueue[gm.nightStepIndex] ?? null) : null;
  const noWolfKillTonight = state.round === 1 && tableRule(state, 'noWolfKillNight1');
  /** Whose eyes open on this step. */
  const wakes = (p: Player) =>
    p.alive &&
    currentNightRole !== null &&
    (currentNightRole === 'lovers'
      ? p.loverId !== null
      : currentNightRole === 'charmed'
        ? Boolean(p.charmed)
        : currentNightRole === 'werewolf'
          ? isWolf(p)
          : p.role === currentNightRole && hasOwnPower(state, p));
  // Living players first; during a night step, the players who wake now lead the list.
  const players = gm.players
    .filter((p) => !p.isHost)
    .sort((a, b) => Number(b.alive) - Number(a.alive) || Number(wakes(b)) - Number(wakes(a)));
  const aliveCount = players.filter((p) => p.alive).length;
  const wolvesAlive = players.filter((p) => p.alive && isWolf(p)).length;
  const offlineCount = players.filter((p) => !p.connected).length;
  const fromVote = state.chainOrigin === 'DAY';
  const pn = gm.pendingNight;
  const seerTeamOnly = tableRule(state, 'seerSees') === 'team';
  const witchSelfHeal = tableRule(state, 'witchSelfHeal');
  const witchOnePotion = tableRule(state, 'witchOnePotionPerNight');
  const witchSeesVictim = tableRule(state, 'witchSeesVictim');
  const witchCanHealCaughtLG = tableRule(state, 'witchCanHealCaughtLittleGirl');
  const doubleSaveKills = tableRule(state, 'doubleSaveKills');
  const poisonBlockedByHeal = witchOnePotion && pn.witchHealed;

  // Narration: each time the night moves on, close the last role's eyes and call the next one.
  const speakKey =
    state.phase === 'NIGHT'
      ? `night-${state.round}-${gm.nightStepIndex}`
      : state.phase === 'DAY_DEBATE' || (state.phase === 'DAWN_RESOLVE' && !fromVote)
        ? `day-${state.round}`
        : null;
  const spokenKey = useRef<string | null>(speakKey);
  const linesFor = (key: string, withCloser: boolean) => {
    const q = gm.nightQueue;
    if (key.startsWith('day-')) {
      const last = q[q.length - 1];
      return [...(withCloser && last ? [stepInfo(last, gm.witchPotions, t, role).closer] : []), dawnOpener];
    }
    const i = gm.nightStepIndex;
    const step = q[i];
    if (!step) return [];
    const before =
      i === 0 ? [nightOpener] : withCloser ? [stepInfo(q[i - 1], gm.witchPotions, t, role, noWolfKillTonight).closer] : [];
    return [...before, stepInfo(step, gm.witchPotions, t, role, noWolfKillTonight).script];
  };
  useEffect(() => {
    if (spokenKey.current === speakKey) return;
    spokenKey.current = speakKey;
    if (narrating && speakKey) narrate(linesFor(speakKey, true), lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speakKey, narrating]);
  useEffect(() => () => stopNarration(), []);

  // Even pacing: every night step lasts at least PACE_MS, so a quick tap never hints that a role is dead or decided.
  const [pacing, setPacing] = useState(() => localStorage.getItem(PACING_KEY) !== '0');
  const stepStartedAt = useRef(Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    stepStartedAt.current = Date.now();
    setNow(Date.now());
  }, [speakKey]);
  const waitLeft =
    pacing && state.phase === 'NIGHT' ? Math.max(0, Math.ceil((PACE_MS - (now - stepStartedAt.current)) / 1000)) : 0;
  useEffect(() => {
    if (waitLeft <= 0) return;
    const id = window.setTimeout(() => setNow(Date.now()), 250);
    return () => window.clearTimeout(id);
  }, [waitLeft, now]);
  const togglePacing = () => {
    const next = !pacing;
    setPacing(next);
    localStorage.setItem(PACING_KEY, next ? '1' : '0');
  };
  const toggleNarration = () => {
    const next = !narrating;
    setNarrating(next);
    localStorage.setItem(NARRATE_KEY, next ? '1' : '0');
    if (next) {
      unlockAudio();
      narrate(speakKey ? linesFor(speakKey, false) : [t('Narration is on.')], lang);
    } else stopNarration();
  };

  const isLastStep = gm.nightStepIndex === gm.nightQueue.length - 1;
  // A dead role's step is a bluff call: read it, pause, and offer no buttons.
  const stepDead =
    currentNightRole !== null &&
    currentNightRole !== 'lovers' &&
    currentNightRole !== 'charmed' &&
    !players.some(
      (p) =>
        p.alive &&
        (currentNightRole === 'werewolf' ? isWolf(p) : p.role === currentNightRole && hasOwnPower(state, p))
    );
  const electing =
    state.phase === 'DAY_DEBATE' && !state.captainSettled && !players.some((p) => p.alive && p.isCaptain);

  const getPlayer = (id: string | null) => players.find((p) => p.id === id) ?? null;
  const revealOnDeath = tableRule(state, 'revealOnDeath');
  const elderPowerLoss = tableRule(state, 'elderPowerLoss');
  const elderSparesHunter = tableRule(state, 'elderSparesHunter');
  const hunterPreAims = tableRule(state, 'hunterPreAims');
  const hunterMayHoldFire = tableRule(state, 'hunterMayHoldFire');
  const lastWordsNames = (gm.lastWordsIds ?? [])
    .map((id) => getPlayer(id)?.name)
    .filter((n): n is string => Boolean(n));
  const lastWordsList =
    lastWordsNames.length <= 1
      ? (lastWordsNames[0] ?? '')
      : t('{head} and {last}', {
          head: lastWordsNames.slice(0, -1).join(', '),
          last: lastWordsNames[lastWordsNames.length - 1],
        });
  const confirm = () => {
    if (!pending) return;
    onGmAction(pending.action);
    setPending(null);
  };

  const askLynch = (p: Player) =>
    setPending({
      title: t('Lynch {name}?', { name: p.name }),
      detail:
        p.role === 'village_idiot' && !p.revealed && !state.powersLost && hasOwnPower(state, p)
          ? idiotSparedRevote
            ? t(
                '{name} is the Village Idiot: the card is revealed, {name} is spared and loses their vote, and the village votes again today.',
                { name: p.name }
              )
            : t(
                '{name} is the Village Idiot: the card is revealed, but {name} is spared and loses their vote. Night falls.',
                { name: p.name }
              )
          : p.role === 'elder' && !state.powersLost && hasOwnPower(state, p) && elderPowerLoss !== 'never'
            ? revealOnDeath
              ? t(
                  '{name} is the Elder: killing them strips every villager of their powers. The card is revealed to everyone.',
                  { name: p.name }
                )
              : t(
                  '{name} is the Elder: killing them strips every villager of their powers. Their card stays face down until the game ends.',
                  { name: p.name }
                )
            : revealOnDeath
              ? t("{name}'s card is revealed to everyone. Undo rewinds the game, not what people saw.", {
                  name: p.name,
                })
              : t('{name} is eliminated. Their card stays face down until the game ends.', {
                  name: p.name,
                }),
      confirmLabel: t('Lynch {name}', { name: p.name }),
      tone: 'crimson',
      action: { type: 'LYNCH_PLAYER', playerId: p.id },
    });
  const askSelfDestruct = (p: Player) =>
    setPending({
      title: t('Self-destruct {name}?', { name: p.name }),
      detail: t('{name} reveals as a Werewolf, dies, and night falls with no vote.', { name: p.name }),
      confirmLabel: t('Self-destruct {name}', { name: p.name }),
      tone: 'crimson',
      action: { type: 'WOLF_SELF_DESTRUCT', playerId: p.id },
    });
  const askNobodyOut = (reason: 'tie' | 'skip' = 'tie') =>
    setPending({
      title: t('End the day with nobody out?'),
      detail:
        reason === 'skip'
          ? t('The village spares everyone. Night {round} begins.', { round: state.round + 1 })
          : t('The vote is a tie. Night {round} begins.', { round: state.round + 1 }),
      confirmLabel: t('Go to Night {round}', { round: state.round + 1 }),
      tone: 'amber',
      action: { type: 'SKIP_VOTE_TO_NIGHT', reason },
    });

  const nextStep = () => {
    if (!isLastStep) {
      onGmAction({ type: 'NEXT_NIGHT_STEP' });
      return;
    }
    const { lines, warnings } = previewDawn(players, gm, state.round, state.powersLost, state.tableRules, t, role);
    setPending({
      title: t('Reveal dawn to everyone?'),
      lines,
      warnings,
      confirmLabel: t('Reveal dawn'),
      tone: 'amber',
      action: { type: 'NEXT_NIGHT_STEP' },
    });
  };

  const peekedCount = players.filter((p) => state.peekedIds.includes(p.id)).length;
  const allPeeked = peekedCount === players.length;
  const startNight = () => {
    if (allPeeked) {
      onGmAction({ type: 'BEGIN_NIGHT' });
      return;
    }
    const waiting = players.filter((p) => !state.peekedIds.includes(p.id)).map((p) => p.name);
    setPending({
      title: t('Start the night without everyone?'),
      detail:
        waiting.length === 1
          ? t('{names} has not looked at their card yet.', { names: waiting.join(', ') })
          : t('{names} have not looked at their card yet.', { names: waiting.join(', ') }),
      confirmLabel: t('Start Night 1'),
      tone: 'amber',
      action: { type: 'BEGIN_NIGHT' },
    });
  };

  const phaseBadge =
    state.phase === 'DEAL'
      ? {
          text: t('Deal'),
          cls: 'bg-accent/20 text-accent-ink',
        }
      : state.phase === 'NIGHT'
        ? {
            text: t('Night {round}', { round: state.round }),
            cls: 'bg-accent/20 text-accent-ink',
          }
        : state.phase === 'DAWN_RESOLVE'
          ? {
              text: fromVote ? t('Day {round}', { round: state.round }) : t('Dawn {round}', { round: state.round }),
              cls: 'bg-danger/20 text-danger-ink',
            }
          : {
              text: t('Day {round}', { round: state.round }),
              cls: 'bg-raised text-ink',
            };

  const bottomBarVisible = Boolean(pending) || state.phase === 'NIGHT';
  const dawnLines = state.dawnMsgs?.length ? state.dawnMsgs.map((m) => tm(m)) : state.dawnSummary;

  const deathList = (
    <ul className="space-y-1">
      {dawnLines.map((line, i) => (
        <li key={i} className="text-sm text-danger-ink font-medium flex items-center gap-2">
          <Skull aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
          {line}
        </li>
      ))}
    </ul>
  );

  return (
    <div className={`space-y-4 ${pending ? 'pb-56 sm:pb-48' : state.phase === 'NIGHT' ? 'pb-24 sm:pb-0' : ''}`}>
      {/* Status strip */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5">
          <div className="flex items-center gap-2.5 order-1">
            <span
              aria-live="polite"
              className={`px-3 py-1 rounded-full text-xs font-bold ${phaseBadge.cls}`}
            >
              {phaseBadge.text}
            </span>
            <p className="text-sm text-muted tabular-nums">
              <strong className="text-ink">{aliveCount}</strong> {t('alive')} ·{' '}
              <strong className="text-danger-ink">{wolvesAlive}</strong> {wolvesAlive === 1 ? t('wolf') : t('wolves')}
              {offlineCount > 0 && (
                <>
                  {' · '}
                  <strong className="text-ink">{offlineCount}</strong> {t('offline')}
                </>
              )}
            </p>
          </div>

            <div ref={moreRef} className="relative shrink-0 order-2 sm:order-3">
              <button
                type="button"
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                aria-label={t('More')}
                onClick={() => setMoreOpen((v) => !v)}
                className={`h-10 w-10 rounded-full flex items-center justify-center transition ${
                  moreOpen ? 'bg-raised text-ink' : 'bg-surface hover:bg-raised text-ink'
                }`}
              >
                <MoreHorizontal aria-hidden="true" className="w-4 h-4" />
              </button>
              {moreOpen && (
                <div role="menu" className="absolute right-0 top-full mt-2 z-40 w-56 p-1.5 rounded-2xl bg-raised shadow-lift space-y-0.5">
                  {state.phase === 'DAY_DEBATE' && (
                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={pacing}
                      onClick={() => {
                        togglePacing();
                        setMoreOpen(false);
                      }}
                      className="w-full h-11 px-3 rounded-xl hover:bg-line text-sm font-medium text-ink flex items-center gap-2.5 text-left"
                    >
                      <Hourglass aria-hidden="true" className="w-4 h-4 text-muted" />
                      <span className="flex-1">{t('Even pacing')}</span>
                      {pacing && <Check aria-hidden="true" className="w-4 h-4 text-accent-ink" />}
                    </button>
                  )}
                  {gm.recoveryCode && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowRecovery((v) => !v);
                        setMoreOpen(false);
                      }}
                      className="w-full h-11 px-3 rounded-xl hover:bg-line text-sm font-medium text-ink flex items-center gap-2.5 text-left"
                    >
                      <KeyRound aria-hidden="true" className="w-4 h-4 text-muted" />
                      {showRecovery ? t('Hide recovery code') : t('Recovery')}
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreOpen(false);
                      setPending({
                        title: t('Back to the lobby?'),
                        detail: t(
                          'This game ends for everyone. You return to the lobby with the same players, roles and table rules, so people can join or leave before you deal again.'
                        ),
                        confirmLabel: t('Back to lobby'),
                        tone: 'crimson',
                        action: { type: 'RESET_TO_LOBBY' },
                      });
                    }}
                    className="w-full h-11 px-3 rounded-xl hover:bg-line text-sm font-medium text-ink flex items-center gap-2.5 text-left text-danger-ink"
                  >
                    <Shuffle aria-hidden="true" className="w-4 h-4" />
                    {t('Restart')}
                  </button>
                </div>
              )}
            </div>
          <div className="flex items-center gap-1.5 flex-wrap order-3 sm:order-2 w-full sm:w-auto">
            {state.phase === 'DAY_DEBATE' && (
              <div ref={timerSettingsRef} className="relative flex items-center gap-1 bg-surface rounded-full pl-3 pr-1 h-10 shrink-0">
                <Timer aria-hidden="true" className="w-3.5 h-3.5 text-accent-ink" />
                <span
                  role="timer"
                  aria-label={displaySeconds < 0 ? `${t('Debate timer')} (${t('Overtime')})` : t('Debate timer')}
                  className={`tabular-nums text-sm font-semibold ml-1 mr-1 ${
                    displaySeconds < 0 ? 'text-danger-ink' : 'text-ink'
                  }`}
                >
                  {formatClock(displaySeconds)}
                  {displaySeconds < 0 && <span className="sr-only"> {t('Overtime')}</span>}
                </span>
                <button
                  type="button"
                  onClick={() => onTimerControl(state.timer.running ? 'PAUSE' : 'START')}
                  className="h-8 px-2.5 rounded-lg hover:bg-raised text-sm font-medium text-accent-ink"
                >
                  {state.timer.running ? t('Pause') : t('Start')}
                </button>
                <button
                  type="button"
                  onClick={() => onTimerControl('START', defenseSecs)}
                  title={t('Restart the timer at {time}', { time: formatShortClock(defenseSecs) })}
                  className="h-8 px-2.5 rounded-lg hover:bg-raised text-sm text-muted hover:text-ink"
                >
                  {t('{time} defense', { time: formatShortClock(defenseSecs) })}
                </button>
                <button
                  type="button"
                  aria-label={t('Timer settings')}
                  aria-expanded={timerSettingsOpen}
                  onClick={() => setTimerSettingsOpen((v) => !v)}
                  className="h-8 w-8 rounded-lg hover:bg-raised text-muted hover:text-ink flex items-center justify-center"
                >
                  <SlidersHorizontal aria-hidden="true" className="w-3.5 h-3.5" />
                </button>
                {timerSettingsOpen && (
                  <div className="absolute right-0 top-12 z-30 w-60 rounded-2xl bg-raised border border-line shadow-lg p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted">{t('Debate')}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={t('Decrease debate time')}
                          disabled={debateSecs <= 60}
                          onClick={() => setDebateSecs((s) => Math.max(60, s - 30))}
                          className="h-8 w-8 rounded-lg bg-surface hover:bg-line disabled:opacity-40 flex items-center justify-center text-ink"
                        >
                          <Minus aria-hidden="true" className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-11 text-center text-sm font-semibold tabular-nums text-ink">
                          {formatShortClock(debateSecs)}
                        </span>
                        <button
                          type="button"
                          aria-label={t('Increase debate time')}
                          disabled={debateSecs >= 900}
                          onClick={() => setDebateSecs((s) => Math.min(900, s + 30))}
                          className="h-8 w-8 rounded-lg bg-surface hover:bg-line disabled:opacity-40 flex items-center justify-center text-ink"
                        >
                          <Plus aria-hidden="true" className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted">{t('Defense')}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={t('Decrease defense time')}
                          disabled={defenseSecs <= 15}
                          onClick={() => setDefenseSecs((s) => Math.max(15, s - 15))}
                          className="h-8 w-8 rounded-lg bg-surface hover:bg-line disabled:opacity-40 flex items-center justify-center text-ink"
                        >
                          <Minus aria-hidden="true" className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-11 text-center text-sm font-semibold tabular-nums text-ink">
                          {formatShortClock(defenseSecs)}
                        </span>
                        <button
                          type="button"
                          aria-label={t('Increase defense time')}
                          disabled={defenseSecs >= 300}
                          onClick={() => setDefenseSecs((s) => Math.min(300, s + 15))}
                          className="h-8 w-8 rounded-lg bg-surface hover:bg-line disabled:opacity-40 flex items-center justify-center text-ink"
                        >
                          <Plus aria-hidden="true" className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
            {state.phase !== 'DAY_DEBATE' && (
            <button
              type="button"
              aria-pressed={pacing}
              onClick={togglePacing}
              title={t('Hold every night step for at least 8 seconds')}
              className={`h-10 px-3 rounded-full border text-sm font-medium flex items-center gap-1.5 transition shrink-0 ${
                pacing
                  ? 'bg-accent/20 border-transparent text-accent-ink'
                  : 'bg-surface border-transparent text-ink hover:bg-raised'
              }`}
            >
              <Hourglass aria-hidden="true" className="w-3.5 h-3.5" />
              <span>{t('Even pacing')}</span>
            </button>
            )}
            {canNarrate() && (
              <div className="flex flex-col items-end">
                <button
                  type="button"
                  aria-pressed={narrating}
                  onClick={toggleNarration}
                  className={`h-10 px-3 rounded-full border text-sm font-medium flex items-center gap-1.5 transition shrink-0 ${
                    narrating
                      ? 'bg-accent/20 border-transparent text-accent-ink'
                      : 'bg-surface border-transparent text-ink hover:bg-raised'
                  }`}
                >
                  {narrating ? (
                    <Volume2 aria-hidden="true" className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX aria-hidden="true" className="w-3.5 h-3.5" />
                  )}
                  <span>{t('Narrate')}</span>
                </button>
                {lang === 'vi' && hasVoice === false && !hasRecordedVoice('vi') && (
                  <p className="text-xs text-muted mt-1 max-w-xs text-right">
                    {t(
                      "This device has no Vietnamese voice. Add one in your phone or computer's speech settings (Text-to-speech), then reload."
                    )}
                  </p>
                )}
              </div>
            )}
            <button
              type="button"
              disabled={gm.undoDepth === 0}
              onClick={onUndo}
              aria-label={
                gm.undoDepth > 0
                  ? t('Undo last action ({count} available)', { count: gm.undoDepth })
                  : t('Nothing to undo')
              }
              className="h-10 px-3 rounded-full bg-surface hover:bg-raised disabled:text-muted disabled:hover:bg-surface disabled:cursor-not-allowed text-sm font-medium text-ink flex items-center gap-1.5 transition shrink-0"
            >
              <Undo2 className="w-3.5 h-3.5" />
              {t('Undo')}
              {gm.undoDepth > 0 && <span className="text-muted tabular-nums">{gm.undoDepth}</span>}
            </button>
          </div>
        </div>
        {showRecovery && gm.recoveryCode && <GmRecoveryCode code={gm.recoveryCode} compact />}
      </div>

      {state.powersLost && state.phase !== 'DEAL' && (
        <p className="bg-surface border border-line rounded-2xl px-4 py-3 text-sm text-muted">
          <strong className="text-ink">
            {elderPowerLoss === 'anyDeath' ? t('The Elder has died.') : t('The village killed its Elder.')}
          </strong>{' '}
          {elderSparesHunter
            ? t(
                'Every villager has lost their powers: their roles are no longer called at night, except the Hunter keeps their shot.'
              )
            : t(
                'Every villager has lost their powers: their roles are no longer called at night and the Hunter no longer shoots.'
              )}
        </p>
      )}

      {lastWordsList && state.phase !== 'DEAL' && (
        <p
          role="status"
          className="bg-accent/10 border border-accent/50 rounded-2xl px-4 py-3 text-sm text-ink font-medium"
        >
          {t('Let {name} say their last words', { name: lastWordsList })}
        </p>
      )}

      {/* Parity: the pack can no longer be outvoted, so the GM may end the game now */}
      {state.phase !== 'DEAL' && !tableRule(state, 'wolvesAutoWinAtParity') && parityIsDecided({ ...state, players }) && (
        <section
          aria-labelledby="parity-heading"
          className="bg-danger/10 border border-danger/50 rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="min-w-0 space-y-1">
            <h2 id="parity-heading" className="text-sm font-semibold text-ink flex items-center gap-2">
              <AlertTriangle aria-hidden="true" className="w-4 h-4 text-danger-ink shrink-0" />
              {t('{wolves} against {villagers}', {
                wolves:
                  wolvesAlive === 1
                    ? t('{count} Werewolf', { count: wolvesAlive })
                    : t('{count} Werewolves', { count: wolvesAlive }),
                villagers:
                  aliveCount - wolvesAlive === 1
                    ? t('{count} villager', { count: aliveCount - wolvesAlive })
                    : t('{count} villagers', { count: aliveCount - wolvesAlive }),
              })}
            </h2>
            <p className="text-sm text-muted">
              {t(
                "House rule: the village can no longer outvote the pack, so many tables end here. The official rules play on until the last villager falls. End now unless a potion, a Hunter's shot or a Captain's double vote can still turn it."
              )}
            </p>
            {players.some((p) => p.alive && p.loverId && isWolf(p)) &&
              players.some((p) => p.alive && p.loverId && !isWolf(p)) && (
                <p className="text-sm text-charm-ink">
                  {tableRule(state, 'cupidWinsWithMixedLovers')
                    ? t(
                        'A Werewolf and a villager are Lovers and both alive: they win with Cupid if only those three (or the two Lovers) remain. Ending now takes that from them.'
                      )
                    : t(
                        'A Werewolf and a villager are Lovers and both alive: they win together if they are the last two. Ending now takes that from them.'
                      )}
                </p>
              )}
          </div>
          <button
            type="button"
            onClick={() =>
              setPending({
                title: t('End the game: Werewolves win?'),
                detail: t('Every card is revealed and the final story is shown to everyone.'),
                confirmLabel: t('Werewolves win'),
                tone: 'crimson',
                action: { type: 'DECLARE_WOLF_WIN' },
              })
            }
            className="h-11 px-4 rounded-xl bg-danger-deep text-ink text-sm font-semibold hover:brightness-110 transition shrink-0"
          >
            {t('End game: Werewolves win')}
          </button>
        </section>
      )}

      {/* Deal: every player looks at their card before the first night */}
      {state.phase === 'DEAL' && (
        <section
          aria-labelledby="deal-heading"
          className="bg-surface border border-accent/40 rounded-3xl p-4 sm:p-5 space-y-3"
        >
          <h2 id="deal-heading" className="font-display text-xl font-extrabold text-ink">
            {t('Everyone looks at their card')}
          </h2>
          <p className="text-base text-ink/90 italic leading-relaxed">
            {t('“Look at your card in secret. Then put your phone face down and close your eyes.”')}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-sm text-muted tabular-nums" aria-live="polite">
              <strong className="text-ink">{peekedCount}</strong>{' '}
              {t('of {total} have looked', { total: players.length })}
            </p>
            <button
              type="button"
              onClick={startNight}
              className={`h-11 px-4 rounded-xl font-semibold text-sm flex items-center gap-1.5 transition ${
                allPeeked
                  ? 'bg-accent text-white hover:brightness-110'
                  : 'bg-raised border border-transparent text-ink hover:bg-line'
              }`}
            >
              <Moon className="w-4 h-4" />
              {allPeeked ? t('Start Night 1') : t('Start without waiting')}
            </button>
          </div>
        </section>
      )}

      {/* Active night script */}
      {state.phase === 'NIGHT' &&
        currentNightRole &&
        (() => {
          const info = stepInfo(currentNightRole, gm.witchPotions, t, role, noWolfKillTonight);
          const allDead = stepDead;
          const lovers = players.filter((p) => p.loverId !== null);
          const noWolfDealt = !players.some((p) => isWolf(p)) && gm.spareCards.includes('werewolf');
          const thiefMustTakeWolf =
            tableRule(state, 'thiefMustTakeAnyWolf') && gm.spareCards.some((c) => WOLF_ROLES.includes(c));
          const father = players.find((p) => p.alive && p.role === 'accursed_wolf_father');
          const hound = players.find((p) => p.role === 'wolf_hound');
          const model = getPlayer(gm.wildChildModelId);
          const lg = players.find((p) => p.role === 'little_girl' && p.alive && hasOwnPower(state, p));
          const seerTarget = getPlayer(pn.seerCheckedId);
          const wolfVictim = getPlayer(pn.wolfTargetId);
          const poisonVictim = getPlayer(pn.witchPoisonId);
          const ward = getPlayer(pn.defenderProtectedId ?? null);
          const lastWard = getPlayer(gm.lastProtectedId);
          const hunterAim = getPlayer(gm.hunterAimId);
          const livingHunterAim = hunterAim?.alive ? hunterAim : null;
          const shieldedVictim = Boolean(wolfVictim) && wolfVictim?.id === ward?.id && !pn.littleGirlCaught;
          const charmedNow = players.filter((p) => p.alive && p.charmed);
          const who =
            currentNightRole === 'lovers'
              ? lovers.length === 2
                ? t('{a} and {b} are the Lovers.', { a: lovers[0].name, b: lovers[1].name })
                : null
              : currentNightRole === 'charmed'
                ? charmedNow.length > 0
                  ? t('Charmed: {names}.', { names: charmedNow.map((p) => p.name).join(', ') })
                  : null
                : wakeLine(
                    players.filter((p) =>
                      currentNightRole === 'werewolf'
                        ? isWolf(p)
                        : p.role === currentNightRole && hasOwnPower(state, p)
                    ),
                    currentNightRole,
                    t,
                    role
                  );

          return (
            <section
              aria-labelledby="night-step-heading"
              className="bg-surface border-2 border-accent/40 rounded-3xl p-4 sm:p-5 lantern-active shadow-lift space-y-4"
            >
              <div className="flex items-center gap-3">
              <div className="flex gap-1 flex-1" aria-hidden="true">
                {gm.nightQueue.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                      i < gm.nightStepIndex ? 'bg-accent' : i === gm.nightStepIndex ? 'bg-accent-ink' : 'bg-raised'
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs font-bold text-accent-ink tabular-nums shrink-0">
                {t('Step {current}/{total}', { current: gm.nightStepIndex + 1, total: gm.nightQueue.length })}
              </span>
              </div>
              <div className="flex items-start gap-4">
                <img
                  src={info.img}
                  alt=""
                  className={`w-20 sm:w-24 aspect-[3/4] rounded-2xl object-cover shrink-0 shadow-lift ${
                    allDead ? 'grayscale brightness-75' : ''
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="min-w-0 space-y-1.5">
                      <h2
                        id="night-step-heading"
                        aria-live="polite"
                        className="font-display text-2xl sm:text-3xl font-extrabold text-ink leading-tight"
                      >
                        {info.name}
                      </h2>
                      {allDead && (
                        <span className="inline-block px-2.5 py-1 rounded-full bg-danger/20 text-danger-ink text-xs font-bold">
                          {t('Dead · Bluff call')}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={nextStep}
                      disabled={waitLeft > 0}
                      className="hidden sm:flex h-10 px-4 rounded-xl bg-accent text-white font-semibold text-sm hover:brightness-110 transition items-center gap-1.5 disabled:bg-raised disabled:text-muted disabled:hover:brightness-100 tabular-nums"
                    >
                      {waitLeft > 0
                        ? t('Hold {seconds}s', { seconds: waitLeft })
                        : isLastStep
                          ? t('Reveal Dawn')
                          : t('Next Role')}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {who && <p className="text-sm font-semibold text-accent-ink mt-1.5">{who}</p>}
                </div>
              </div>
              <div className="space-y-2">
                  {gm.nightStepIndex === 0 && (
                    <p className="text-lg text-ink/80 leading-relaxed">“{nightOpener}”</p>
                  )}
                  <p className="text-lg sm:text-xl text-ink font-medium leading-relaxed">“{info.script}”</p>
                  {info.note && <p className="text-sm text-accent-ink mt-1.5">{info.note}</p>}
                  <div className="flex items-center justify-between gap-2 mt-1.5">
                    <p className="text-sm text-muted italic">{t('Then: “{closer}”', { closer: info.closer })}</p>
                    {narrating && speakKey && (
                      <button
                        type="button"
                        onClick={() => {
                          unlockAudio();
                          narrate(linesFor(speakKey, false), lang);
                        }}
                        className="h-9 px-2.5 rounded-xl text-sm text-accent-ink hover:bg-accent/10 flex items-center gap-1.5 shrink-0"
                      >
                        <Volume2 aria-hidden="true" className="w-3.5 h-3.5" />
                        {t('Read again')}
                      </button>
                    )}
                  </div>
                  {currentNightRole === 'lovers' && lovers.length < 2 && (
                    <p className="text-sm text-accent-ink mt-1.5">
                      {t('Cupid did not link two Lovers. Go back with Undo, or read the call and move on.')}
                    </p>
                  )}
                  {currentNightRole === 'lovers' && lovers.length === 2 && tableRule(state, 'loversSeeRoles') && (
                    <p className="text-sm text-accent-ink mt-1.5">
                      {t("Lovers also see each other's card on their phones.")}
                    </p>
                  )}
                  {allDead && (
                    <p className="text-sm text-muted mt-1.5">
                      {t('Read the call aloud anyway and pause, so nobody learns this role is gone.')}
                    </p>
                  )}

                  {currentNightRole === 'thief' && !allDead && (
                    <div className="mt-3 pt-3 border-t border-line flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setShown({
                            heading: t('The spare cards'),
                            cards: gm.spareCards.map((c) => ({
                              role: c,
                              caption: role(c),
                            })),
                          })
                        }
                        className="h-11 px-3 rounded-xl bg-accent text-white text-sm font-semibold flex items-center gap-1.5"
                      >
                        <Smartphone aria-hidden="true" className="w-4 h-4" />
                        {t('Show the Thief')}
                      </button>
                      {gm.spareCards.map((c, idx) => (
                        <button
                          key={`${c}-${idx}`}
                          type="button"
                          disabled={thiefMustTakeWolf && !WOLF_ROLES.includes(c)}
                          onClick={() => onGmAction({ type: 'THIEF_SWAP', spareIndex: idx })}
                          className="h-11 pl-1.5 pr-3 rounded-xl bg-accent/15 border border-transparent hover:bg-accent/25 text-sm font-medium text-ink flex items-center gap-2"
                        >
                          <img src={ROLES[c].img} alt="" className="w-6 h-8 rounded object-cover" />
                          {t('Take {role}', { role: role(c) })}
                        </button>
                      ))}
                      {!gm.spareCards.every((c) => c === 'werewolf') && !noWolfDealt && !thiefMustTakeWolf && (
                        <button
                          type="button"
                          onClick={() => onGmAction({ type: 'NEXT_NIGHT_STEP' })}
                          className="h-11 px-3 rounded-xl bg-raised border border-transparent hover:bg-line text-sm font-medium text-ink"
                        >
                          {t('Keep the Thief card')}
                        </button>
                      )}
                      {noWolfDealt && (
                        <p className="w-full text-sm text-accent-ink">
                          {t('No Werewolf was dealt, so the Thief must take the Werewolf card.')}
                        </p>
                      )}
                      {thiefMustTakeWolf && !noWolfDealt && (
                        <p className="w-full text-sm text-accent-ink">
                          {t('A spare card is a Werewolf, so the Thief must take a Werewolf card.')}
                        </p>
                      )}
                    </div>
                  )}

                  {currentNightRole === 'seer' &&
                    !allDead &&
                    seerTarget &&
                    (() => {
                      const targetIsWolf = isWolf(seerTarget);
                      return (
                        <p
                          role="status"
                          className="mt-3 pt-3 border-t border-line flex items-center gap-2 text-sm text-muted"
                        >
                          {!seerTeamOnly && (
                            <img src={ROLES[seerTarget.role].img} alt="" className="w-7 h-9 rounded object-cover" />
                          )}
                          <span>
                            {t('Show the Seer:')} <strong className="text-ink">{seerTarget.name}</strong>{' '}
                            {t('is')}{' '}
                            <strong
                              className={`font-display text-base ${
                                (seerTeamOnly ? targetIsWolf : seerTarget.role === 'werewolf')
                                  ? 'text-danger-ink'
                                  : 'text-good-ink'
                              }`}
                            >
                              {seerTeamOnly
                                ? targetIsWolf
                                  ? t('Werewolf')
                                  : t('Not a werewolf')
                                : seerTarget.role === 'werewolf'
                                  ? t('a Werewolf')
                                  : t('the {role} (Village)', { role: role(seerTarget.role) })}
                            </strong>
                            {!seerTeamOnly && seerTarget.wolfSide && (
                              <span className="block text-accent-ink">
                                {t('Now hunts with the pack. The Seer only sees the card.')}
                              </span>
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setShown(
                                seerTeamOnly
                                  ? {
                                      heading: seerTarget.name,
                                      verdict: {
                                        label: targetIsWolf ? t('Werewolf') : t('Not a werewolf'),
                                        wolf: targetIsWolf,
                                      },
                                    }
                                  : {
                                      heading: seerTarget.name,
                                      cards: [
                                        {
                                          role: seerTarget.role,
                                          caption: role(seerTarget.role),
                                        },
                                      ],
                                    }
                              )
                            }
                            className="ml-auto h-10 px-3 rounded-xl bg-accent text-white text-sm font-semibold flex items-center gap-1.5 shrink-0"
                          >
                            <Smartphone aria-hidden="true" className="w-4 h-4" />
                            {t('Show the Seer')}
                          </button>
                        </p>
                      );
                    })()}

                  {currentNightRole === 'wolf_hound' && !allDead && hound && (
                    <div className="mt-3 pt-3 border-t border-line flex flex-wrap gap-2">
                      {[
                        { wolf: false, label: t('Stays with the village') },
                        { wolf: true, label: t('Joins the Werewolves') },
                      ].map((o) => (
                        <button
                          key={String(o.wolf)}
                          type="button"
                          aria-pressed={Boolean(hound.wolfSide) === o.wolf}
                          onClick={() => onGmAction({ type: 'WOLF_HOUND_CHOOSE', wolf: o.wolf })}
                          className={`${chip} ${
                            Boolean(hound.wolfSide) === o.wolf
                              ? o.wolf
                                ? 'bg-danger-deep text-ink border-danger-deep'
                                : 'bg-good text-ground border-good font-semibold'
                              : 'bg-raised border-transparent text-ink hover:bg-line'
                          }`}
                        >
                          {Boolean(hound.wolfSide) === o.wolf && <Check className="w-3.5 h-3.5" />}
                          {o.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {(currentNightRole === 'big_bad_wolf' || currentNightRole === 'white_werewolf') && !allDead && (
                    <div className="mt-3 pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
                      <p>
                        {currentNightRole === 'big_bad_wolf' ? t('Second victim:') : t('Turns on:')}{' '}
                        <strong className="text-danger-ink">
                          {getPlayer(
                            currentNightRole === 'big_bad_wolf'
                              ? (pn.bigBadTargetId ?? null)
                              : (pn.whiteTargetId ?? null)
                          )?.name ??
                            (currentNightRole === 'big_bad_wolf' ? t('tap Devour on a player below') : t('nobody yet'))}
                        </strong>
                      </p>
                      {(currentNightRole === 'big_bad_wolf' ? pn.bigBadTargetId : pn.whiteTargetId) && (
                        <button
                          type="button"
                          onClick={() =>
                            onGmAction(
                              currentNightRole === 'big_bad_wolf'
                                ? { type: 'BIG_BAD_TARGET', playerId: null }
                                : { type: 'WHITE_WOLF_TARGET', playerId: null }
                            )
                          }
                          className="h-10 px-3 rounded-xl text-sm font-medium text-muted hover:text-ink"
                        >
                          {t('Nobody tonight')}
                        </button>
                      )}
                    </div>
                  )}

                  {(currentNightRole === 'raven' || currentNightRole === 'piper') && !allDead && (
                    <div className="mt-3 pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
                      <p>
                        {currentNightRole === 'raven' ? t('Marked:') : t('Charmed tonight:')}{' '}
                        <strong className="text-ink">
                          {currentNightRole === 'raven'
                            ? (getPlayer(pn.ravenTargetId ?? null)?.name ?? t('tap Mark on a player below, or nobody'))
                            : (pn.piperPicks ?? []).map((id) => getPlayer(id)?.name).join(` ${t('and')} `) ||
                              t('tap Charm on two players below')}
                        </strong>
                      </p>
                      {currentNightRole === 'raven' && pn.ravenTargetId && (
                        <button
                          type="button"
                          onClick={() => onGmAction({ type: 'RAVEN_MARK', playerId: null })}
                          className="h-10 px-3 rounded-xl text-sm font-medium text-muted hover:text-ink"
                        >
                          {t('Nobody tonight')}
                        </button>
                      )}
                    </div>
                  )}

                  {currentNightRole === 'wild_child' && !allDead && (
                    <p className="mt-3 pt-3 border-t border-line text-sm text-muted">
                      {t('Role model:')}{' '}
                      <strong className="text-ink">
                        {model ? model.name : t('tap Role model on a player below')}
                      </strong>
                    </p>
                  )}

                  {currentNightRole === 'defender' && !allDead && (
                    <p className="mt-3 pt-3 border-t border-line text-sm text-muted">
                      {t('Protected:')}{' '}
                      <strong className={ward ? 'text-good-ink' : 'text-ink'}>
                        {ward ? ward.name : t('tap Protect on a player below')}
                      </strong>
                      {lastWard && lastWard.alive && !tableRule(state, 'defenderMayRepeat') && (
                        <span className="block mt-1">
                          {t("{name} was protected last night and can't be chosen again.", { name: lastWard.name })}
                        </span>
                      )}
                    </p>
                  )}

                  {currentNightRole === 'hunter' && !allDead && (
                    <div className="mt-3 pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
                      <p>
                        {t('Pinned target:')}{' '}
                        <strong className={livingHunterAim ? 'text-danger-ink' : 'text-ink'}>
                          {livingHunterAim ? livingHunterAim.name : t('tap Aim on a player below')}
                        </strong>
                      </p>
                      {hunterMayHoldFire && livingHunterAim && (
                        <button
                          type="button"
                          onClick={() => onGmAction({ type: 'HUNTER_AIM', playerId: null })}
                          className="h-10 px-3 rounded-xl text-sm font-medium text-muted hover:text-ink"
                        >
                          {t('Nobody tonight')}
                        </button>
                      )}
                    </div>
                  )}

                  {currentNightRole === 'werewolf' &&
                    (noWolfKillTonight ? (
                      <p className="mt-3 pt-3 border-t border-line text-sm text-accent-ink">
                        {t('First night: the pack only opens its eyes to recognise one another. No victim tonight.')}
                      </p>
                    ) : (
                      <div className="mt-3 pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
                        <p>
                          {t('Victim:')}{' '}
                          <strong className={wolfVictim ? 'text-danger-ink' : 'text-ink'}>
                            {wolfVictim ? wolfVictim.name : t('tap Target on a player below')}
                          </strong>
                        </p>
                        {pn.wolfTargetId && (
                          <button
                            type="button"
                            onClick={() => onGmAction({ type: 'WOLF_TARGET', playerId: null })}
                            className="h-10 px-3 rounded-xl text-sm font-medium text-muted hover:text-ink"
                          >
                            {t('Nobody tonight')}
                          </button>
                        )}
                        {lg && state.round === 1 && tableRule(state, 'littleGirlPeeksFromNight2') && (
                          <span className="text-xs text-muted">
                            {t('Little Girl ({name}) may not peek tonight.', { name: lg.name })}
                          </span>
                        )}
                        {lg && !(state.round === 1 && tableRule(state, 'littleGirlPeeksFromNight2')) && (
                          <button
                            type="button"
                            aria-pressed={pn.littleGirlCaught}
                            onClick={() => onGmAction({ type: 'TOGGLE_LITTLE_GIRL_CAUGHT' })}
                            className={`${chip} ${
                              pn.littleGirlCaught
                                ? 'bg-danger-deep text-ink border-danger-deep'
                                : 'bg-raised border-danger/40 text-danger-ink hover:bg-danger/10'
                            }`}
                          >
                            {pn.littleGirlCaught && <Check className="w-3.5 h-3.5" />}
                            {pn.littleGirlCaught
                              ? t('Little Girl ({name}) caught', { name: lg.name })
                              : t('Catch Little Girl ({name})', { name: lg.name })}
                          </button>
                        )}
                        {father && !gm.infectUsed && (
                          <button
                            type="button"
                            aria-pressed={Boolean(pn.infect)}
                            disabled={!wolfVictim || pn.littleGirlCaught || isWolf(wolfVictim)}
                            onClick={() => onGmAction({ type: 'FATHER_TOGGLE_INFECT' })}
                            className={`${chip} ${
                              pn.infect
                                ? 'bg-danger-deep text-ink border-danger-deep'
                                : 'bg-raised border-danger/40 text-danger-ink hover:bg-danger/10 disabled:border-line disabled:text-muted disabled:cursor-not-allowed'
                            }`}
                          >
                            {pn.infect && <Check className="w-3.5 h-3.5" />}
                            {pn.infect
                              ? t('{father} infects {victim}', {
                                  father: father.name,
                                  victim: wolfVictim?.name ?? t('the victim'),
                                })
                              : t('Infect instead ({name}, once)', { name: father.name })}
                          </button>
                        )}
                      </div>
                    ))}

                  {currentNightRole === 'witch' &&
                    !allDead &&
                    (() => {
                      const shieldBlocksHeal = shieldedVictim && !doubleSaveKills;
                      const selfHealBlocked =
                        !pn.witchHealed &&
                        wolfVictim?.role === 'witch' &&
                        (witchSelfHeal === 'never' || (witchSelfHeal === 'night1' && state.round !== 1));
                      const caughtLgBlocked = !pn.witchHealed && pn.littleGirlCaught && !witchCanHealCaughtLG;
                      const healBlockedByPoison = !pn.witchHealed && witchOnePotion && Boolean(pn.witchPoisonId);
                      const healDisabled =
                        gm.witchPotions.healUsed ||
                        !wolfVictim ||
                        shieldBlocksHeal ||
                        Boolean(pn.infect) ||
                        selfHealBlocked ||
                        caughtLgBlocked ||
                        healBlockedByPoison;
                      const healReason =
                        gm.witchPotions.healUsed || !wolfVictim || shieldBlocksHeal || Boolean(pn.infect)
                          ? null
                          : selfHealBlocked
                            ? witchSelfHeal === 'night1'
                              ? t('Cannot self-heal after Night 1.')
                              : t('Cannot self-heal.')
                            : caughtLgBlocked
                              ? t('Cannot save a caught Little Girl.')
                              : healBlockedByPoison
                                ? t('One potion per night: clear poison to heal.')
                                : null;
                      const hasVictimToShow =
                        Boolean(wolfVictim) && !shieldBlocksHeal && !(pn.infect && !pn.littleGirlCaught);
                      const victimGuidance =
                        witchSeesVictim === 'never'
                          ? gm.witchPotions.healUsed
                            ? t('Do not show the victim.')
                            : t('Do not show the victim: ask if she wants to heal whoever the wolves attacked.')
                          : witchSeesVictim === 'whileHeal'
                            ? gm.witchPotions.healUsed
                              ? t('Do not show the victim: her heal potion is already used.')
                              : hasVictimToShow
                                ? t('Point to {name} to show the Witch (she still has her heal potion).', {
                                    name: wolfVictim!.name,
                                  })
                                : null
                            : hasVictimToShow
                              ? t('Point to {name} to show the Witch.', { name: wolfVictim!.name })
                              : null;

                      return (
                        <div className="mt-3 pt-3 border-t border-line space-y-2 text-sm text-muted">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p>
                              {t('Werewolf victim:')}{' '}
                              <strong
                                className={
                                  wolfVictim && !shieldBlocksHeal && !(pn.infect && !pn.littleGirlCaught)
                                    ? 'text-danger-ink'
                                    : 'text-ink'
                                }
                              >
                                {!wolfVictim
                                  ? t('none')
                                  : shieldBlocksHeal
                                    ? t('none (the Defender saved {name})', { name: wolfVictim.name })
                                    : pn.infect && !pn.littleGirlCaught
                                      ? t('none ({name} is infected, not killed)', { name: wolfVictim.name })
                                      : shieldedVictim && doubleSaveKills
                                        ? t('{name} (shielded by Defender — healing kills them)', {
                                            name: wolfVictim.name,
                                          })
                                        : wolfVictim.name}
                              </strong>
                            </p>
                            <button
                              type="button"
                              aria-pressed={pn.witchHealed}
                              disabled={healDisabled}
                              onClick={() => onGmAction({ type: 'WITCH_TOGGLE_HEAL' })}
                              className={`${chip} ${
                                pn.witchHealed
                                  ? 'bg-good text-white border-good font-semibold'
                                  : 'bg-raised border-good/50 text-good-ink hover:bg-good/15 disabled:border-line disabled:text-muted disabled:hover:bg-raised disabled:cursor-not-allowed'
                              }`}
                            >
                              {pn.witchHealed && <Check className="w-3.5 h-3.5" />}
                              {gm.witchPotions.healUsed
                                ? t('Heal potion used')
                                : pn.witchHealed
                                  ? t('Healing')
                                  : t('Use heal potion')}
                            </button>
                          </div>
                          {victimGuidance && (
                            <p
                              className={
                                witchSeesVictim === 'never' ||
                                (witchSeesVictim === 'whileHeal' && gm.witchPotions.healUsed)
                                  ? 'text-accent-ink'
                                  : 'text-muted'
                              }
                            >
                              {victimGuidance}
                            </p>
                          )}
                          {healReason && <p className="text-accent-ink">{healReason}</p>}
                          <div className="flex items-center justify-between gap-2 min-h-10">
                            <p>
                              {t('Poison:')}{' '}
                              <span className="text-ink">
                                {gm.witchPotions.poisonUsed
                                  ? t('already used')
                                  : poisonBlockedByHeal
                                    ? t('unavailable tonight (one potion per night)')
                                    : poisonVictim
                                      ? t('on {name}', { name: poisonVictim.name })
                                      : t('tap Poison on a player below')}
                              </span>
                            </p>
                            {pn.witchPoisonId && (
                              <button
                                type="button"
                                onClick={() =>
                                  onGmAction({
                                    type: 'WITCH_SET_POISON',
                                    playerId: null,
                                  })
                                }
                                className="h-10 px-3 rounded-xl text-sm font-medium text-charm-ink hover:bg-charm/15"
                              >
                                {t('Clear poison')}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                </div>
            </section>
          );
        })()}

      {state.phase === 'DAWN_RESOLVE' &&
        gm.pendingResolutions[0] &&
        (() => {
          const res = gm.pendingResolutions[0];
          const actor = getPlayer(res.playerId);
          const isHunter = res.type === 'HUNTER_SHOT';
          const isScapegoatVoters = res.type === 'SCAPEGOAT_VOTERS';
          const canHoldFire = isHunter && Boolean(state.tableRules?.hunterMayHoldFire);
          const canDestroyBadge = res.type === 'CAPTAIN_SUCCESSION' && captainMayDestroyBadge;
          return (
            <section className="bg-surface border border-danger/60 rounded-2xl p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-semibold text-ink flex items-center gap-2">
                  {isHunter ? (
                    <Crosshair aria-hidden="true" className="w-5 h-5 text-danger-ink shrink-0" />
                  ) : isScapegoatVoters ? (
                    <Users aria-hidden="true" className="w-5 h-5 text-accent-ink shrink-0" />
                  ) : (
                    <Crown aria-hidden="true" className="w-5 h-5 text-accent-ink shrink-0" />
                  )}
                  {isHunter
                    ? t('{name} takes a final shot', { name: actor?.name ?? t('The Hunter') })
                    : isScapegoatVoters
                      ? t("{name} chooses tomorrow's voters", { name: actor?.name ?? t('The Scapegoat') })
                      : t('{name} names a successor', { name: actor?.name ?? t('The Captain') })}
                </h2>
                {canHoldFire && (
                  <button
                    type="button"
                    onClick={() => onGmAction({ type: 'HUNTER_HOLD_FIRE' })}
                    className="h-10 px-3 rounded-xl bg-raised border border-transparent hover:border-accent/50 text-sm text-ink shrink-0"
                  >
                    {t('Hold fire')}
                  </button>
                )}
                {canDestroyBadge && (
                  <button
                    type="button"
                    onClick={() => onGmAction({ type: 'CAPTAIN_DESTROY_BADGE' })}
                    className="h-10 px-3 rounded-xl bg-raised border border-transparent hover:border-accent/50 text-sm text-ink shrink-0"
                  >
                    {t('Tear up the badge')}
                  </button>
                )}
                {isScapegoatVoters && (
                  <button
                    type="button"
                    onClick={() => onGmAction({ type: 'SCAPEGOAT_SET_VOTERS', voterIds: scapegoatPicks })}
                    className="h-10 px-4 rounded-xl bg-accent text-white font-semibold text-sm hover:brightness-110 shrink-0"
                  >
                    {t('Save voters')}
                  </button>
                )}
              </div>
              <p className="text-sm text-muted">
                {isHunter
                  ? canHoldFire
                    ? t(
                        'Ask the Hunter who they shoot, then tap Shoot on that player, or tap Hold fire if they choose not to shoot.'
                      )
                    : t(
                        'Ask the Hunter who they shoot, then tap Shoot on that player. This must happen before play continues.'
                      )
                  : isScapegoatVoters
                    ? t(
                        'Ask the Scapegoat who may vote tomorrow, toggle those players below, then tap Save voters ({count} allowed).',
                        { count: scapegoatPicks.length }
                      )
                    : canDestroyBadge
                      ? t(
                          'Ask the dying Captain who inherits the badge, then tap Make Captain on that player, or tap Tear up the badge if they destroy it.'
                        )
                      : t('Ask the dying Captain who inherits the badge, then tap Make Captain on that player.')}
                {fromVote && ` ${t('Unless that ends the game, night falls right after.')}`}
              </p>
              {!fromVote && dawnLines.length > 0 && (
                <div className="pt-2 space-y-1">
                  <h3 className="text-sm font-semibold text-muted">
                    {revealOnDeath
                      ? t(
                          '“The sun rises. Everyone, open your eyes.” Name the dead and turn their cards face up, but keep how they died to yourself.'
                        )
                      : t(
                          '“The sun rises. Everyone, open your eyes.” Name the dead, but keep their cards face down and how they died to yourself.'
                        )}
                  </h3>
                  {deathList}
                </div>
              )}
            </section>
          );
        })()}

      {state.phase === 'DAY_DEBATE' && (
        <section className="bg-surface border border-accent/40 rounded-3xl p-5 space-y-4">
          <h2 className="font-display text-xl font-extrabold text-ink flex items-center gap-2">
            {electing ? (
              <Crown aria-hidden="true" className="w-5 h-5 text-gold shrink-0" />
            ) : (
              <Sun aria-hidden="true" className="w-5 h-5 text-accent-ink shrink-0" />
            )}
            {electing
              ? t('Day {round}: elect a Captain', { round: state.round })
              : t('Day {round}: debate and vote', { round: state.round })}
          </h2>
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-muted">{t('Last night')}</h3>
            {dawnLines.length > 0 && (
              <p className="text-sm text-muted">
                {revealOnDeath
                  ? t('Name the dead and turn their cards face up. Keep how they died to yourself.')
                  : t('Read only the names. Their cards and the causes are for you: players see just who died.')}
              </p>
            )}
            {dawnLines.length > 0 ? (
              deathList
            ) : (
              <p className="text-sm text-good-ink font-medium">{t('A peaceful night. Nobody died.')}</p>
            )}
          </div>
          {electing ? (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-sm text-muted">
                {captainVoteWeight === 2
                  ? t('The village elects a Captain, whose vote counts double. Tap Make Captain on the winner.')
                  : captainVoteWeight === 1.5
                    ? t('The village elects a Captain, whose vote counts 1.5x. Tap Make Captain on the winner.')
                    : t('The village elects a Captain, who breaks tied votes. Tap Make Captain on the winner.')}
              </p>
              <button
                type="button"
                onClick={() => onGmAction({ type: 'SKIP_CAPTAIN' })}
                className="h-10 px-3 rounded-xl bg-raised border border-transparent hover:bg-line text-sm text-ink"
              >
                {t('Play without a Captain')}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-muted">
                {t('Let the village debate, then count the vote below or tap Lynch on the player voted out.')}
              </p>
              {state.ravenMark && (
                <p className="text-sm text-accent-ink">
                  {t('“The Raven has marked {name}: two votes against them today.”', { name: state.ravenMark })}
                </p>
              )}
              {state.scapegoatVoters !== null && (() => {
                const allowed = players.filter((p) => p.alive && !p.revealed && state.scapegoatVoters!.includes(p.id));
                return (
                  <p className="text-sm text-accent-ink">
                    {allowed.length > 0
                      ? t('“Only {names} may vote today (chosen by the Scapegoat).”', {
                          names: allowed.map((p) => p.name).join(', '),
                        })
                      : t('“Nobody may vote today (barred by the Scapegoat).”')}
                  </p>
                );
              })()}
              {players.some((p) => p.alive && p.role === 'stuttering_judge' && hasOwnPower(state, p)) &&
                !gm.judgeUsed &&
                !state.powersLost && (
                <button
                  type="button"
                  aria-pressed={gm.judgeArmed}
                  onClick={() => onGmAction({ type: 'JUDGE_SIGNAL' })}
                  className={`${chip} ${
                    gm.judgeArmed
                      ? 'bg-accent text-white border-accent font-semibold'
                      : 'bg-raised border-transparent text-ink hover:bg-line'
                  }`}
                >
                  {gm.judgeArmed && <Check className="w-3.5 h-3.5" />}
                  {gm.judgeArmed ? t('Judge signalled: a second vote follows') : t('The Judge gave their sign')}
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {state.phase === 'DAY_DEBATE' && !electing && (
        <VoteCounter
          key={`${state.round}-${gm.judgeUsed}-${players.filter((p) => p.revealed).length}`}
          players={players.filter((p) => p.alive)}
          ravenMarkId={players.find((p) => p.name === state.ravenMark)?.id ?? null}
          scapegoat={
            state.powersLost
              ? null
              : (players.find((p) => p.alive && p.role === 'scapegoat' && hasOwnPower(state, p)) ?? null)
          }
          tieVote={tieVote}
          allowNoLynch={allowNoLynch}
          captainVoteWeight={captainVoteWeight}
          scapegoatVoters={state.scapegoatVoters}
          onScapegoat={() =>
            setPending({
              title: t('The Scapegoat takes the blame?'),
              detail: revealOnDeath
                ? t('The vote is tied, so the Scapegoat is eliminated instead. The card is revealed to everyone.')
                : t(
                    'The vote is tied, so the Scapegoat is eliminated instead. Their card stays face down until the game ends.'
                  ),
              confirmLabel: t('Eliminate the Scapegoat'),
              tone: 'crimson',
              action: { type: 'SCAPEGOAT_TIE' },
            })
          }
          onLynch={askLynch}
          onNobodyOut={askNobodyOut}
        />
      )}

      {/* Player grid */}
      <ul className="grid grid-cols-2 lg:grid-cols-3 gap-2.5" aria-label={t('Players')}>
        {players.map((p) => {
          const roleDef = ROLES[p.role];
          const isWolfTarget = state.phase === 'NIGHT' && pn.wolfTargetId === p.id;
          const isPoisonTarget = state.phase === 'NIGHT' && pn.witchPoisonId === p.id;
          const isCupidPick = state.phase === 'NIGHT' && pn.cupidPicked.includes(p.id);
          const isInspected = state.phase === 'NIGHT' && pn.seerCheckedId === p.id;
          const isWard = state.phase === 'NIGHT' && pn.defenderProtectedId === p.id;
          const wakesNow = wakes(p);
          const canAct = state.phase === 'NIGHT' && !stepDead;
          const looked = state.peekedIds.includes(p.id);
          return (
            <li
              key={p.id}
              className={`border-2 rounded-3xl p-3 flex flex-col gap-3 min-w-0 transition-colors ${
                !p.alive
                  ? 'bg-ground border-surface'
                  : isWolfTarget
                    ? 'bg-danger/10 border-danger'
                    : isPoisonTarget
                      ? 'bg-charm/10 border-charm'
                      : wakesNow
                        ? 'bg-surface border-accent'
                        : 'bg-surface border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={roleDef.img}
                  alt=""
                  className={`w-11 aspect-[3/4] rounded-xl object-cover shrink-0 ${
                    !p.alive ? 'grayscale brightness-50' : ''
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`font-bold text-[15px] truncate ${!p.alive ? 'line-through text-muted' : 'text-ink'}`}
                    >
                      {p.name}
                    </span>
                    {p.isCaptain && <Crown aria-label={t('Captain')} className="w-3.5 h-3.5 text-gold shrink-0" />}
                    {p.loverId && <Heart aria-label={t('Lover')} className="w-3.5 h-3.5 text-charm-ink shrink-0" />}
                    {p.charmed && p.alive && (
                      <span className="px-2 py-0.5 rounded-full bg-charm/15 text-charm-ink text-xs font-semibold">{t('Charmed')}</span>
                    )}
                    {p.revealed && p.alive && (
                      <span className="px-2 py-0.5 rounded-full bg-raised text-muted text-xs font-semibold">
                        {t('Spared · no vote')}
                      </span>
                    )}
                    {state.phase === 'DAY_DEBATE' &&
                      state.scapegoatVoters !== null &&
                      p.alive &&
                      !p.revealed &&
                      !state.scapegoatVoters.includes(p.id) && (
                        <span className="px-1.5 py-0.5 rounded bg-raised border border-transparent text-muted text-xs">
                          {t('Barred · no vote')}
                        </span>
                      )}
                    {isWard && currentNightRole !== 'defender' && (
                      <Shield aria-label={t('Protected tonight')} className="w-3.5 h-3.5 text-good-ink shrink-0" />
                    )}
                    {wakesNow && (
                      <span className="px-2 py-0.5 rounded-full bg-accent/20 text-accent-ink text-xs font-bold">
                        {t('Wakes now')}
                      </span>
                    )}
                    {!p.connected && (
                      <span className="flex items-center gap-1 text-xs text-muted shrink-0">
                        <WifiOff aria-hidden="true" className="w-3 h-3" />
                        {t('offline')}
                      </span>
                    )}
                  </div>
                  <div className={`text-[13px] truncate ${isWolf(p) && p.alive ? 'text-danger-ink' : 'text-muted'}`}>
                    {role(p.role)}
                    {p.wolfSide ? ` · ${hasOwnPower(state, p) ? t('with the pack') : t('pack (no power)')}` : ''}
                    {gm.wildChildModelId === p.id ? ` · ${t('role model')}` : ''}
                    {hunterPreAims && gm.hunterAimId === p.id && p.alive ? ` · ${t('Hunter target')}` : ''}
                    {!p.alive ? ` · ${t('dead')}` : ''}
                  </div>
                </div>
              </div>

              {p.alive && (
                <div className="mt-auto flex flex-wrap gap-1.5 [&>button]:flex-1 [&>button]:min-w-0">
                  {state.phase === 'DEAL' && (
                    <span className={`text-sm flex items-center gap-1 ${looked ? 'text-good-ink' : 'text-muted'}`}>
                      {looked && <Check aria-hidden="true" className="w-3.5 h-3.5" />}
                      {looked ? t('Looked') : t('Not yet')}
                    </span>
                  )}
                  {canAct &&
                    currentNightRole === 'cupid' &&
                    (tableRule(state, 'cupidMayLinkSelf') || p.role !== 'cupid') && (
                      <button
                        type="button"
                        aria-pressed={isCupidPick}
                        onClick={() => onGmAction({ type: 'CUPID_TOGGLE', playerId: p.id })}
                        className={`${chip} ${
                          isCupidPick
                            ? 'bg-charm-deep text-ink border-charm-deep'
                            : 'bg-raised border-transparent hover:border-charm text-ink'
                        }`}
                      >
                        <Heart className="w-3.5 h-3.5" />
                        {isCupidPick ? t('Linked') : t('Link')}
                      </button>
                    )}
                  {canAct && currentNightRole === 'seer' && p.role !== 'seer' && (
                    <button
                      type="button"
                      aria-pressed={isInspected}
                      onClick={() => onGmAction({ type: 'SEER_INSPECT', playerId: p.id })}
                      className={`${chip} ${
                        isInspected
                          ? 'bg-accent text-white border-accent font-semibold'
                          : 'bg-accent/15 border-transparent hover:bg-accent/25 text-accent-ink'
                      }`}
                    >
                      {isInspected && <Check className="w-3.5 h-3.5" />}
                      {isInspected ? t('Inspected') : t('Inspect')}
                    </button>
                  )}
                  {canAct &&
                    currentNightRole === 'defender' &&
                    (tableRule(state, 'defenderMayProtectSelf') || p.role !== 'defender') && (
                      <button
                        type="button"
                        aria-pressed={isWard}
                        disabled={!tableRule(state, 'defenderMayRepeat') && p.id === gm.lastProtectedId}
                        onClick={() => onGmAction({ type: 'DEFENDER_PROTECT', playerId: p.id })}
                        className={`${chip} ${
                          isWard
                            ? 'bg-good text-white border-good font-semibold'
                            : 'bg-raised border-good/50 hover:bg-good/15 text-good-ink disabled:border-line disabled:text-muted disabled:hover:bg-raised disabled:cursor-not-allowed'
                        }`}
                      >
                        {isWard ? <Check className="w-3.5 h-3.5" /> : <Shield className="w-3.5 h-3.5" />}
                        {!tableRule(state, 'defenderMayRepeat') && p.id === gm.lastProtectedId
                          ? t('Last night')
                          : isWard
                            ? t('Protected')
                            : t('Protect')}
                      </button>
                    )}
                  {canAct && currentNightRole === 'wild_child' && p.role !== 'wild_child' && (
                    <button
                      type="button"
                      aria-pressed={gm.wildChildModelId === p.id}
                      onClick={() => onGmAction({ type: 'WILD_CHILD_MODEL', playerId: p.id })}
                      className={`${chip} ${
                        gm.wildChildModelId === p.id
                          ? 'bg-accent text-white border-accent font-semibold'
                          : 'bg-accent/15 border-transparent hover:bg-accent/25 text-accent-ink'
                      }`}
                    >
                      {gm.wildChildModelId === p.id && <Check className="w-3.5 h-3.5" />}
                      {t('Role model')}
                    </button>
                  )}
                  {canAct && currentNightRole === 'big_bad_wolf' && !isWolf(p) && p.id !== pn.wolfTargetId && (
                    <button
                      type="button"
                      aria-pressed={pn.bigBadTargetId === p.id}
                      onClick={() => onGmAction({ type: 'BIG_BAD_TARGET', playerId: p.id })}
                      className={`${chip} ${
                        pn.bigBadTargetId === p.id
                          ? 'bg-danger-deep text-ink border-danger-deep'
                          : 'bg-danger/15 border-transparent hover:bg-danger/25 text-danger-ink'
                      }`}
                    >
                      {pn.bigBadTargetId === p.id && <Check className="w-3.5 h-3.5" />}
                      {t('Devour')}
                    </button>
                  )}
                  {canAct && currentNightRole === 'white_werewolf' && isWolf(p) && p.role !== 'white_werewolf' && (
                    <button
                      type="button"
                      aria-pressed={pn.whiteTargetId === p.id}
                      onClick={() => onGmAction({ type: 'WHITE_WOLF_TARGET', playerId: p.id })}
                      className={`${chip} ${
                        pn.whiteTargetId === p.id
                          ? 'bg-danger-deep text-ink border-danger-deep'
                          : 'bg-danger/15 border-transparent hover:bg-danger/25 text-danger-ink'
                      }`}
                    >
                      {pn.whiteTargetId === p.id && <Check className="w-3.5 h-3.5" />}
                      {t('Kill')}
                    </button>
                  )}
                  {canAct && currentNightRole === 'raven' && (
                    <button
                      type="button"
                      aria-pressed={pn.ravenTargetId === p.id}
                      onClick={() => onGmAction({ type: 'RAVEN_MARK', playerId: p.id })}
                      className={`${chip} ${
                        pn.ravenTargetId === p.id
                          ? 'bg-accent text-white border-accent font-semibold'
                          : 'bg-accent/15 border-transparent hover:bg-accent/25 text-accent-ink'
                      }`}
                    >
                      {pn.ravenTargetId === p.id && <Check className="w-3.5 h-3.5" />}
                      {t('Mark')}
                    </button>
                  )}
                  {canAct && currentNightRole === 'piper' && p.role !== 'piper' && !p.charmed && (
                    <button
                      type="button"
                      aria-pressed={(pn.piperPicks ?? []).includes(p.id)}
                      onClick={() => onGmAction({ type: 'PIPER_TOGGLE', playerId: p.id })}
                      className={`${chip} ${
                        (pn.piperPicks ?? []).includes(p.id)
                          ? 'bg-charm-deep text-ink border-charm-deep'
                          : 'bg-charm/15 border-transparent hover:bg-charm/25 text-charm-ink'
                      }`}
                    >
                      {(pn.piperPicks ?? []).includes(p.id) && <Check className="w-3.5 h-3.5" />}
                      {t('Charm')}
                    </button>
                  )}
                  {canAct &&
                    currentNightRole === 'werewolf' &&
                    !noWolfKillTonight &&
                    (!isWolf(p) || tableRule(state, 'wolvesMayBitePackmate')) && (
                    <button
                      type="button"
                      aria-pressed={isWolfTarget}
                      onClick={() => onGmAction({ type: 'WOLF_TARGET', playerId: p.id })}
                      className={`${chip} ${
                        isWolfTarget
                          ? 'bg-danger-deep text-ink border-danger-deep'
                          : 'bg-danger/15 border-transparent hover:bg-danger/25 text-danger-ink'
                      }`}
                    >
                      {isWolfTarget && <Check className="w-3.5 h-3.5" />}
                      {t('Target')}
                    </button>
                  )}
                  {canAct && currentNightRole === 'hunter' && p.role !== 'hunter' && (
                    <button
                      type="button"
                      aria-pressed={gm.hunterAimId === p.id}
                      onClick={() => onGmAction({ type: 'HUNTER_AIM', playerId: p.id })}
                      className={`${chip} ${
                        gm.hunterAimId === p.id
                          ? 'bg-danger-deep text-ink border-danger-deep'
                          : 'bg-raised border-danger/40 hover:bg-danger/15 text-danger-ink'
                      }`}
                    >
                      {gm.hunterAimId === p.id ? <Check className="w-3.5 h-3.5" /> : <Crosshair className="w-3.5 h-3.5" />}
                      {gm.hunterAimId === p.id ? t('Aimed') : t('Aim')}
                    </button>
                  )}
                  {canAct && currentNightRole === 'witch' && !gm.witchPotions.poisonUsed && (
                    <button
                      type="button"
                      aria-pressed={isPoisonTarget}
                      disabled={poisonBlockedByHeal}
                      title={poisonBlockedByHeal ? t('One potion per night: undo heal to poison.') : undefined}
                      onClick={() =>
                        onGmAction({
                          type: 'WITCH_SET_POISON',
                          playerId: p.id,
                        })
                      }
                      className={`${chip} ${
                        isPoisonTarget
                          ? 'bg-charm-deep text-ink border-charm-deep'
                          : 'bg-charm/15 border-transparent hover:bg-charm/25 text-charm-ink'
                      }`}
                    >
                      {isPoisonTarget && <Check className="w-3.5 h-3.5" />}
                      {t('Poison')}
                    </button>
                  )}
                  {state.phase === 'DAWN_RESOLVE' && gm.pendingResolutions[0]?.type === 'SCAPEGOAT_VOTERS' && (
                    <button
                      type="button"
                      aria-pressed={scapegoatPicks.includes(p.id)}
                      onClick={() =>
                        setScapegoatPicks((prev) =>
                          prev.includes(p.id) ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                        )
                      }
                      className={`${chip} ${
                        scapegoatPicks.includes(p.id)
                          ? 'bg-good text-white border-good font-semibold'
                          : 'bg-raised border-transparent hover:border-accent/50 text-ink'
                      }`}
                    >
                      {scapegoatPicks.includes(p.id) && <Check className="w-3.5 h-3.5" />}
                      {scapegoatPicks.includes(p.id) ? t('May vote') : t('No vote')}
                    </button>
                  )}
                  {state.phase === 'DAWN_RESOLVE' &&
                    gm.pendingResolutions[0] &&
                    gm.pendingResolutions[0].type !== 'SCAPEGOAT_VOTERS' && (
                    <button
                      type="button"
                      onClick={() =>
                        setPending(
                          gm.pendingResolutions[0].type === 'HUNTER_SHOT'
                            ? {
                                title: t('Shoot {name}?', { name: p.name }),
                                detail:
                                  p.role === 'elder' && !state.powersLost && hasOwnPower(state, p) && elderPowerLoss !== 'never'
                                    ? revealOnDeath
                                      ? t(
                                          '{name} is the Elder: killing them strips every villager of their powers. The card is revealed to everyone.',
                                          { name: p.name }
                                        )
                                      : t(
                                          '{name} is the Elder: killing them strips every villager of their powers. Their card stays face down until the game ends.',
                                          { name: p.name }
                                        )
                                    : revealOnDeath
                                      ? t(
                                          "{name}'s card is revealed to everyone. Undo rewinds the game, not what people saw.",
                                          { name: p.name }
                                        )
                                      : t('{name} is eliminated. Their card stays face down until the game ends.', {
                                          name: p.name,
                                        }),
                                confirmLabel: t('Shoot {name}', { name: p.name }),
                                tone: 'crimson',
                                action: {
                                  type: 'RESOLVE_CHAIN',
                                  targetId: p.id,
                                },
                              }
                            : {
                                title: t('Make {name} Captain?', { name: p.name }),
                                confirmLabel: t('Make {name} Captain', { name: p.name }),
                                tone: 'amber',
                                action: {
                                  type: 'RESOLVE_CHAIN',
                                  targetId: p.id,
                                },
                              }
                        )
                      }
                      className={`${chip} bg-danger/15 border-transparent text-danger-ink hover:bg-danger/25`}
                    >
                      {gm.pendingResolutions[0].type === 'HUNTER_SHOT' ? t('Shoot') : t('Make Captain')}
                    </button>
                  )}
                  {state.phase === 'DAY_DEBATE' && tableRule(state, 'wolfSelfDestruct') && isWolf(p) && (
                    <button
                      type="button"
                      onClick={() => askSelfDestruct(p)}
                      className={`${chip} bg-raised border-danger/40 hover:bg-danger/10 text-danger-ink`}
                    >
                      {t('Self-destruct')}
                    </button>
                  )}
                  {state.phase === 'DAY_DEBATE' && electing && (
                    <button
                      type="button"
                      onClick={() => onGmAction({ type: 'TOGGLE_CAPTAIN', playerId: p.id })}
                      className={`${chip} bg-accent/15 border-transparent hover:bg-accent/25 text-accent-ink`}
                    >
                      <Crown className="w-3.5 h-3.5" />
                      {t('Make Captain')}
                    </button>
                  )}
                  {state.phase === 'DAY_DEBATE' && !electing && (
                    <button
                      type="button"
                      onClick={() => askLynch(p)}
                      className={`${chip} bg-danger/15 border-transparent text-danger-ink hover:bg-danger/25`}
                    >
                      {t('Lynch')}
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {/* Full-screen card to turn toward one player; nothing else of the console shows. */}
      {shown &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('Showing {heading}', { heading: shown.heading })}
            className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center gap-6 p-6"
            onClick={() => setShown(null)}
          >
            <p className="font-display text-2xl font-semibold text-ink text-center">{shown.heading}</p>
            {shown.verdict ? (
              <div
                className={`px-8 py-6 rounded-2xl border-2 text-center ${
                  shown.verdict.wolf
                    ? 'bg-danger/15 border-danger/60 text-danger-ink'
                    : 'bg-good/15 border-good/60 text-good-ink'
                }`}
              >
                <p className="font-display text-3xl font-bold">{shown.verdict.label}</p>
              </div>
            ) : (
              <div className="flex gap-4 justify-center">
                {(shown.cards ?? []).map((c, i) => (
                  <figure key={i} className="text-center space-y-2">
                    <img
                      src={ROLES[c.role].img}
                      alt=""
                      className={`${(shown.cards?.length ?? 0) > 1 ? 'w-36' : 'w-56'} aspect-[3/4] rounded-xl object-cover border border-line`}
                    />
                    <figcaption
                      className={`font-display text-xl font-semibold ${c.role === 'werewolf' || c.role === 'accursed_wolf_father' ? 'text-danger-ink' : 'text-ink'}`}
                    >
                      {c.caption}
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
            <button
              type="button"
              autoFocus
              onClick={() => setShown(null)}
              className="h-12 px-6 rounded-2xl bg-surface border border-transparent text-sm font-medium text-ink flex items-center gap-2"
            >
              <X aria-hidden="true" className="w-4 h-4" />
              {t('Done')}
            </button>
          </div>,
          document.body
        )}

      {/* Bottom bar: a pending confirmation, or at night the step's primary action under the thumb. */}
      {bottomBarVisible && (
        <div
          className={`fixed inset-x-0 bottom-0 z-30 bg-ground/90 backdrop-blur-md px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-12px_32px_-12px_rgba(0,0,0,0.8)] ${
            pending ? '' : 'sm:hidden'
          }`}
        >
          <div className="max-w-5xl mx-auto">
            {pending ? (
              <div role="alertdialog" aria-labelledby="confirm-title" className="space-y-2.5">
                <h2 id="confirm-title" className="font-display text-lg font-bold text-ink">
                  {pending.title}
                </h2>
                {pending.detail && <p className="text-sm text-muted">{pending.detail}</p>}
                {pending.lines && (
                  <ul className="space-y-0.5">
                    {pending.lines.map((l, i) => (
                      <li key={i} className="text-sm text-ink">
                        {l}
                      </li>
                    ))}
                  </ul>
                )}
                {pending.warnings && pending.warnings.length > 0 && (
                  <ul className="space-y-0.5">
                    {pending.warnings.map((w, i) => (
                      <li key={i} className="text-sm text-accent-ink flex items-center gap-1.5">
                        <AlertTriangle aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                        {w}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setPending(null)}
                    className="h-14 px-5 rounded-2xl bg-surface hover:bg-raised text-base font-semibold text-ink"
                  >
                    {t('Cancel')}
                  </button>
                  <button
                    type="button"
                    autoFocus
                    onClick={confirm}
                    className={`flex-1 h-14 px-5 rounded-2xl font-bold text-base ${
                      pending.tone === 'crimson' ? 'bg-danger-deep text-ink' : 'bg-accent text-white'
                    }`}
                  >
                    {pending.confirmLabel}
                  </button>
                </div>
              </div>
            ) : (
              currentNightRole && (
                <div className="flex items-center gap-2">
                    {seatRequestCount > 0 && (
                      <button
                        type="button"
                        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                        className="h-9 px-2.5 rounded-xl bg-accent/15 border border-accent/50 text-accent-ink text-sm font-medium flex items-center gap-1.5 shrink-0"
                      >
                        <Smartphone aria-hidden="true" className="w-3.5 h-3.5" />
                        {t('{count} waiting', { count: seatRequestCount })}
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={nextStep}
                    disabled={waitLeft > 0}
                    className="relative overflow-hidden flex-1 h-14 px-5 rounded-2xl bg-accent text-white font-bold text-base flex items-center justify-center gap-2 shadow-glow active:scale-[0.98] transition disabled:bg-accent/35 disabled:text-white/80 disabled:shadow-none tabular-nums"
                  >
                    {waitLeft > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 bg-accent transition-[width] duration-1000 ease-linear"
                        style={{ width: `${100 - (waitLeft / (PACE_MS / 1000)) * 100}%` }}
                      />
                    )}
                    <span className="relative flex items-center gap-2">
                    {waitLeft > 0
                      ? t('Hold {seconds}s', { seconds: waitLeft })
                      : isLastStep
                        ? t('Reveal Dawn')
                        : t('Next Role')}
                    <ArrowRight className="w-4 h-4" />
                    </span>
                  </button>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
