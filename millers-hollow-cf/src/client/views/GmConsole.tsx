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
  RotateCcw,
  Shield,
  Skull,
  Smartphone,
  Sun,
  Timer,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { hasOwnPower, wolvesHaveParity } from '../../shared/engine';
import type { MsgParam, RoleTextField } from '../../shared/i18n';
import { isWolf, ROLES, WOLF_ROLES } from '../../shared/roles';
import { tableRule } from '../../shared/tableRules';
import type { GmAction, NightStep, Player, ProjectedRoomState, RoleId, TableRules } from '../../shared/types';
import { GmRecoveryCode } from '../components/GmRecoveryCode';
import { VoteCounter } from '../components/VoteCounter';
import { useT } from '../lib/i18n';
import { canNarrate, narrate, NARRATE_KEY, stopNarration } from '../lib/narrator';

interface GmConsoleProps {
  state: ProjectedRoomState;
  displaySeconds: number;
  onGmAction: (action: GmAction) => void;
  onUndo: () => void;
  onTimerControl: (op: 'START' | 'PAUSE' | 'RESET', seconds?: number) => void;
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
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** A card (or team verdict) the GM turns toward one player: the Seer's answer, or the Thief's two spares. */
interface ShownCard {
  heading: string;
  cards?: Array<{ role: RoleId; caption: string }>;
  verdict?: { label: string; wolf: boolean };
}

type TFn = (s: string, p?: Record<string, MsgParam>) => string;
type RoleFn = (id: RoleId, field?: RoleTextField) => string;

/** Roles that wake as a group are called by the plural. */
function groupName(id: RoleId, t: TFn): string | null {
  if (id === 'werewolf') return t('Werewolves');
  if (id === 'sister') return t('Sisters');
  if (id === 'brother') return t('Brothers');
  return null;
}

/** What the GM sees and reads for a night step. The Lovers' step borrows Cupid's card. */
function stepInfo(
  step: NightStep,
  witchPotions: { healUsed: boolean; poisonUsed: boolean },
  t: TFn,
  role: RoleFn,
  noWolfKillTonight = false
) {
  if (step === 'lovers') {
    return {
      name: t('The Lovers'),
      img: ROLES.cupid.img,
      script: t(
        'I will touch the two Lovers on the shoulder. Lovers, open your eyes and look at each other. If one of you dies, the other dies of grief.'
      ),
      closer: t('Lovers, close your eyes.'),
      note: null as string | null,
    };
  }
  if (step === 'charmed') {
    return {
      name: t('The Charmed'),
      img: ROLES.piper.img,
      script: t(
        'I will touch the players the Piper charmed tonight. Everyone who is charmed, open your eyes and recognise one another.'
      ),
      closer: t('Charmed ones, close your eyes.'),
      note: null as string | null,
    };
  }
  if (step === 'hunter') {
    return {
      name: role('hunter'),
      img: ROLES.hunter.img,
      script: t('Hunter, open your eyes and point to the player you will shoot if you die.'),
      closer: t('{name}, close your eyes.', { name: role('hunter') }),
      note: null as string | null,
    };
  }
  const roleDef = ROLES[step];
  // The call itself never changes, so the table can't count the Witch's potions by ear; the note is for the GM only.
  let note: string | null = null;
  if (step === 'witch') {
    const { healUsed, poisonUsed } = witchPotions;
    if (healUsed && poisonUsed) note = t('Both potions are used: pause as if she were choosing.');
    else if (healUsed) note = t('Only the poison is left.');
    else if (poisonUsed) note = t('Only the heal is left.');
  }
  const group = groupName(step, t);
  const name =
    step === 'werewolf'
      ? t('The Werewolves')
      : step === 'sister'
        ? t('The Sisters')
        : step === 'brother'
          ? t('The Brothers')
          : role(step);
  const closer = t('{name}, close your eyes.', { name: group ?? role(step) });
  const script =
    step === 'werewolf' && noWolfKillTonight
      ? t('Werewolves, open your eyes and recognise one another. Nobody dies tonight.')
      : role(step, 'script');
  return { name, img: roleDef.img, script, closer, note };
}

const PACING_KEY = 'mh_pacing';
const PACE_MS = 8000;

const chip = 'h-10 px-3 rounded-lg text-sm font-medium border transition flex items-center gap-1.5';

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
  const [shown, setShown] = useState<ShownCard | null>(null);
  const [scapegoatPicks, setScapegoatPicks] = useState<string[]>([]);
  const [narrating, setNarrating] = useState(() => canNarrate() && localStorage.getItem(NARRATE_KEY) === '1');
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
    if (next) narrate(speakKey ? linesFor(speakKey, false) : [t('Narration is on.')], lang);
    else stopNarration();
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
          cls: 'bg-amberlamp/20 text-amberlamp border-amberlamp/40',
        }
      : state.phase === 'NIGHT'
        ? {
            text: t('Night {round}', { round: state.round }),
            cls: 'bg-plum/20 text-plum-ink border-plum/40',
          }
        : state.phase === 'DAWN_RESOLVE'
          ? {
              text: fromVote ? t('Day {round}', { round: state.round }) : t('Dawn {round}', { round: state.round }),
              cls: 'bg-crimson/20 text-crimson-ink border-crimson/40',
            }
          : {
              text: t('Day {round}', { round: state.round }),
              cls: 'bg-amberlamp/20 text-amberlamp border-amberlamp/40',
            };

  const bottomBarVisible = Boolean(pending) || state.phase === 'NIGHT';
  const dawnLines = state.dawnMsgs?.length ? state.dawnMsgs.map((m) => tm(m)) : state.dawnSummary;

  const deathList = (
    <ul className="space-y-1">
      {dawnLines.map((line, i) => (
        <li key={i} className="text-sm text-crimson-ink font-medium flex items-center gap-2">
          <Skull aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
          {line}
        </li>
      ))}
    </ul>
  );

  return (
    <div className={`space-y-4 ${pending ? 'pb-56 sm:pb-48' : state.phase === 'NIGHT' ? 'pb-24 sm:pb-0' : ''}`}>
      {/* Status strip */}
      <div className="bg-slateink border border-hairline rounded-2xl p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              aria-live="polite"
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold uppercase tracking-wider border ${phaseBadge.cls}`}
            >
              {phaseBadge.text}
            </span>
            <p className="text-sm text-ash tabular-nums">
              <strong className="text-parchment">{aliveCount}</strong> {t('alive')} ·{' '}
              <strong className="text-crimson-ink">{wolvesAlive}</strong> {wolvesAlive === 1 ? t('wolf') : t('wolves')}
              {offlineCount > 0 && (
                <>
                  {' · '}
                  <strong className="text-parchment">{offlineCount}</strong> {t('offline')}
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {state.phase === 'DAY_DEBATE' && (
              <div className="flex items-center gap-1 bg-obsidian border border-hairline rounded-lg pl-2.5 pr-1 h-10">
                <Timer aria-hidden="true" className="w-3.5 h-3.5 text-amberlamp" />
                <span
                  role="timer"
                  aria-label={t('Debate timer')}
                  className="font-mono text-sm font-semibold text-parchment tabular-nums ml-1 mr-1"
                >
                  {formatClock(displaySeconds)}
                </span>
                <button
                  type="button"
                  onClick={() => onTimerControl(state.timer.running ? 'PAUSE' : 'START')}
                  className="h-8 px-2.5 rounded-md hover:bg-slatehover text-sm font-medium text-amberlamp"
                >
                  {state.timer.running ? t('Pause') : t('Start')}
                </button>
                <button
                  type="button"
                  onClick={() => onTimerControl('START', 60)}
                  aria-label={t('Restart the timer at one minute')}
                  className="h-8 px-2 rounded-md hover:bg-slatehover text-sm text-ash hover:text-parchment font-mono"
                >
                  1:00
                </button>
              </div>
            )}
            <button
              type="button"
              aria-pressed={pacing}
              onClick={togglePacing}
              title={t('Hold every night step for at least 8 seconds')}
              className={`h-10 px-3 rounded-lg border text-sm flex items-center gap-1.5 transition ${
                pacing
                  ? 'bg-amberlamp/15 border-amberlamp/60 text-amberlamp'
                  : 'bg-obsidian border-hairline text-parchment hover:border-amberlamp/50'
              }`}
            >
              <Timer aria-hidden="true" className="w-3.5 h-3.5" />
              {t('Even pacing')}
            </button>
            {canNarrate() && (
              <button
                type="button"
                aria-pressed={narrating}
                onClick={toggleNarration}
                className={`h-10 px-3 rounded-lg border text-sm flex items-center gap-1.5 transition ${
                  narrating
                    ? 'bg-amberlamp/15 border-amberlamp/60 text-amberlamp'
                    : 'bg-obsidian border-hairline text-parchment hover:border-amberlamp/50'
                }`}
              >
                {narrating ? (
                  <Volume2 aria-hidden="true" className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX aria-hidden="true" className="w-3.5 h-3.5" />
                )}
                {t('Narrate')}
              </button>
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
              className="h-10 px-3 rounded-lg bg-obsidian border border-hairline hover:border-amberlamp/50 disabled:text-ash disabled:hover:border-hairline disabled:cursor-not-allowed text-sm text-parchment flex items-center gap-1.5 transition"
            >
              <Undo2 className="w-3.5 h-3.5" />
              {t('Undo')}
              {gm.undoDepth > 0 && <span className="font-mono text-ash tabular-nums">{gm.undoDepth}</span>}
            </button>
            <button
              type="button"
              onClick={() =>
                setPending({
                  title: t('Restart with new roles?'),
                  detail: t(
                    'Everyone gets a new card from the same deck and the game starts again from the deal. This game is lost, and every player sees the reset.'
                  ),
                  confirmLabel: t('Deal new cards'),
                  tone: 'crimson',
                  action: { type: 'START_GAME' },
                })
              }
              className="h-10 px-3 rounded-lg bg-obsidian border border-hairline hover:border-crimson/60 text-sm text-parchment flex items-center gap-1.5 transition"
            >
              <RotateCcw aria-hidden="true" className="w-3.5 h-3.5" />
              {t('Restart')}
            </button>
            {gm.recoveryCode && (
              <button
                type="button"
                aria-expanded={showRecovery}
                onClick={() => setShowRecovery((v) => !v)}
                className="h-10 px-3 rounded-lg bg-obsidian border border-hairline hover:border-amberlamp/50 text-sm text-ash hover:text-parchment transition"
              >
                {t('Recovery')}
              </button>
            )}
          </div>
        </div>
        {showRecovery && gm.recoveryCode && <GmRecoveryCode code={gm.recoveryCode} compact />}
      </div>

      {state.powersLost && state.phase !== 'DEAL' && (
        <p className="bg-slateink border border-hairline rounded-2xl px-4 py-3 text-sm text-ash">
          <strong className="text-parchment">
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
          className="bg-amberlamp/10 border border-amberlamp/50 rounded-2xl px-4 py-3 text-sm text-parchment font-medium"
        >
          {t('Let {name} say their last words', { name: lastWordsList })}
        </p>
      )}

      {/* Parity: the pack can no longer be outvoted, so the GM may end the game now */}
      {state.phase !== 'DEAL' && !tableRule(state, 'wolvesAutoWinAtParity') && wolvesHaveParity({ players }) && (
        <section
          aria-labelledby="parity-heading"
          className="bg-crimson/10 border border-crimson/50 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="min-w-0 space-y-1">
            <h2 id="parity-heading" className="text-sm font-semibold text-parchment flex items-center gap-2">
              <AlertTriangle aria-hidden="true" className="w-4 h-4 text-crimson-ink shrink-0" />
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
            <p className="text-sm text-ash">
              {t(
                "House rule: the village can no longer outvote the pack, so many tables end here. The official rules play on until the last villager falls. End now unless a potion, a Hunter's shot or a Captain's double vote can still turn it."
              )}
            </p>
            {players.some((p) => p.alive && p.loverId && isWolf(p)) &&
              players.some((p) => p.alive && p.loverId && !isWolf(p)) && (
                <p className="text-sm text-plum-ink">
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
            className="h-11 px-4 rounded-lg bg-crimson-deep text-parchment text-sm font-semibold hover:brightness-110 transition shrink-0"
          >
            {t('End game: Werewolves win')}
          </button>
        </section>
      )}

      {/* Deal: every player looks at their card before the first night */}
      {state.phase === 'DEAL' && (
        <section
          aria-labelledby="deal-heading"
          className="bg-slateink border border-amberlamp/40 rounded-2xl p-4 sm:p-5 space-y-3"
        >
          <h2 id="deal-heading" className="font-serif text-xl font-semibold text-parchment">
            {t('Everyone looks at their card')}
          </h2>
          <p className="text-base text-parchment/90 italic leading-relaxed">
            {t('“Look at your card in secret. Then put your phone face down and close your eyes.”')}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-sm text-ash tabular-nums" aria-live="polite">
              <strong className="text-parchment">{peekedCount}</strong>{' '}
              {t('of {total} have looked', { total: players.length })}
            </p>
            <button
              type="button"
              onClick={startNight}
              className={`h-11 px-4 rounded-lg font-semibold text-sm flex items-center gap-1.5 transition ${
                allPeeked
                  ? 'bg-amberlamp text-obsidian hover:brightness-110'
                  : 'bg-obsidian border border-hairline text-parchment hover:border-amberlamp/50'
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
              className="bg-slateink border border-amberlamp/40 rounded-2xl p-4 sm:p-5 lantern-active"
            >
              <div className="flex items-start gap-4">
                <img
                  src={info.img}
                  alt=""
                  className="w-16 h-21 rounded-lg object-cover border border-hairline shrink-0 hidden sm:block"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono text-amberlamp tabular-nums">
                        {t('Step {current}/{total}', {
                          current: gm.nightStepIndex + 1,
                          total: gm.nightQueue.length,
                        })}
                      </span>
                      <h2
                        id="night-step-heading"
                        aria-live="polite"
                        className="font-serif text-lg sm:text-xl font-semibold text-parchment"
                      >
                        {info.name}
                      </h2>
                      {allDead && (
                        <span className="px-2 py-0.5 rounded bg-crimson/20 border border-crimson/40 text-xs font-mono text-crimson-ink uppercase">
                          {t('Dead · Bluff call')}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={nextStep}
                      disabled={waitLeft > 0}
                      className="hidden sm:flex h-10 px-4 rounded-lg bg-amberlamp text-obsidian font-semibold text-sm hover:brightness-110 transition items-center gap-1.5 disabled:bg-slatehover disabled:text-ash disabled:hover:brightness-100 tabular-nums"
                    >
                      {waitLeft > 0
                        ? t('Hold {seconds}s', { seconds: waitLeft })
                        : isLastStep
                          ? t('Reveal Dawn')
                          : t('Next Role')}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {who && <p className="text-sm text-amberlamp mt-1">{who}</p>}
                  {gm.nightStepIndex === 0 && (
                    <p className="text-base text-parchment/90 italic mt-2 leading-relaxed">“{nightOpener}”</p>
                  )}
                  <p className="text-base text-parchment/90 italic mt-2 leading-relaxed">“{info.script}”</p>
                  {info.note && <p className="text-sm text-amberlamp mt-1.5">{info.note}</p>}
                  <div className="flex items-center justify-between gap-2 mt-1.5">
                    <p className="text-sm text-ash italic">{t('Then: “{closer}”', { closer: info.closer })}</p>
                    {narrating && speakKey && (
                      <button
                        type="button"
                        onClick={() => narrate(linesFor(speakKey, false), lang)}
                        className="h-9 px-2.5 rounded-lg text-sm text-amberlamp hover:bg-amberlamp/10 flex items-center gap-1.5 shrink-0"
                      >
                        <Volume2 aria-hidden="true" className="w-3.5 h-3.5" />
                        {t('Read again')}
                      </button>
                    )}
                  </div>
                  {currentNightRole === 'lovers' && lovers.length < 2 && (
                    <p className="text-sm text-amberlamp mt-1.5">
                      {t('Cupid did not link two Lovers. Go back with Undo, or read the call and move on.')}
                    </p>
                  )}
                  {currentNightRole === 'lovers' && lovers.length === 2 && tableRule(state, 'loversSeeRoles') && (
                    <p className="text-sm text-amberlamp mt-1.5">
                      {t("Lovers also see each other's card on their phones.")}
                    </p>
                  )}
                  {allDead && (
                    <p className="text-sm text-ash mt-1.5">
                      {t('Read the call aloud anyway and pause, so nobody learns this role is gone.')}
                    </p>
                  )}

                  {currentNightRole === 'thief' && !allDead && (
                    <div className="mt-3 pt-3 border-t border-hairline flex flex-wrap gap-2">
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
                        className="h-11 px-3 rounded-lg bg-amberlamp text-obsidian text-sm font-semibold flex items-center gap-1.5"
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
                          className="h-11 pl-1.5 pr-3 rounded-lg bg-obsidian border border-amberlamp/40 hover:bg-amberlamp/15 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium text-parchment flex items-center gap-2"
                        >
                          <img src={ROLES[c].img} alt="" className="w-6 h-8 rounded object-cover" />
                          {t('Take {role}', { role: role(c) })}
                        </button>
                      ))}
                      {!gm.spareCards.every((c) => c === 'werewolf') && !noWolfDealt && !thiefMustTakeWolf && (
                        <button
                          type="button"
                          onClick={() => onGmAction({ type: 'NEXT_NIGHT_STEP' })}
                          className="h-11 px-3 rounded-lg bg-obsidian border border-hairline hover:border-amberlamp/50 text-sm font-medium text-parchment"
                        >
                          {t('Keep the Thief card')}
                        </button>
                      )}
                      {noWolfDealt && (
                        <p className="w-full text-sm text-amberlamp">
                          {t('No Werewolf was dealt, so the Thief must take the Werewolf card.')}
                        </p>
                      )}
                      {thiefMustTakeWolf && !noWolfDealt && (
                        <p className="w-full text-sm text-amberlamp">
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
                          className="mt-3 pt-3 border-t border-hairline flex items-center gap-2 text-sm text-ash"
                        >
                          {!seerTeamOnly && (
                            <img src={ROLES[seerTarget.role].img} alt="" className="w-7 h-9 rounded object-cover" />
                          )}
                          <span>
                            {t('Show the Seer:')} <strong className="text-parchment">{seerTarget.name}</strong>{' '}
                            {t('is')}{' '}
                            <strong
                              className={`font-serif text-base ${
                                (seerTeamOnly ? targetIsWolf : seerTarget.role === 'werewolf')
                                  ? 'text-crimson-ink'
                                  : 'text-sage-ink'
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
                              <span className="block text-amberlamp">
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
                            className="ml-auto h-10 px-3 rounded-lg bg-amberlamp text-obsidian text-sm font-semibold flex items-center gap-1.5 shrink-0"
                          >
                            <Smartphone aria-hidden="true" className="w-4 h-4" />
                            {t('Show the Seer')}
                          </button>
                        </p>
                      );
                    })()}

                  {currentNightRole === 'wolf_hound' && !allDead && hound && (
                    <div className="mt-3 pt-3 border-t border-hairline flex flex-wrap gap-2">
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
                                ? 'bg-crimson-deep text-parchment border-crimson-deep'
                                : 'bg-sage text-obsidian border-sage font-semibold'
                              : 'bg-obsidian border-hairline text-parchment hover:border-amberlamp/50'
                          }`}
                        >
                          {Boolean(hound.wolfSide) === o.wolf && <Check className="w-3.5 h-3.5" />}
                          {o.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {(currentNightRole === 'big_bad_wolf' || currentNightRole === 'white_werewolf') && !allDead && (
                    <div className="mt-3 pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-sm text-ash">
                      <p>
                        {currentNightRole === 'big_bad_wolf' ? t('Second victim:') : t('Turns on:')}{' '}
                        <strong className="text-crimson-ink">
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
                          className="h-10 px-3 rounded-lg text-sm font-medium text-ash hover:text-parchment"
                        >
                          {t('Nobody tonight')}
                        </button>
                      )}
                    </div>
                  )}

                  {(currentNightRole === 'raven' || currentNightRole === 'piper') && !allDead && (
                    <div className="mt-3 pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-sm text-ash">
                      <p>
                        {currentNightRole === 'raven' ? t('Marked:') : t('Charmed tonight:')}{' '}
                        <strong className="text-parchment">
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
                          className="h-10 px-3 rounded-lg text-sm font-medium text-ash hover:text-parchment"
                        >
                          {t('Nobody tonight')}
                        </button>
                      )}
                    </div>
                  )}

                  {currentNightRole === 'wild_child' && !allDead && (
                    <p className="mt-3 pt-3 border-t border-hairline text-sm text-ash">
                      {t('Role model:')}{' '}
                      <strong className="text-parchment">
                        {model ? model.name : t('tap Role model on a player below')}
                      </strong>
                    </p>
                  )}

                  {currentNightRole === 'defender' && !allDead && (
                    <p className="mt-3 pt-3 border-t border-hairline text-sm text-ash">
                      {t('Protected:')}{' '}
                      <strong className={ward ? 'text-sage-ink' : 'text-parchment'}>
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
                    <div className="mt-3 pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-sm text-ash">
                      <p>
                        {t('Pinned target:')}{' '}
                        <strong className={livingHunterAim ? 'text-crimson-ink' : 'text-parchment'}>
                          {livingHunterAim ? livingHunterAim.name : t('tap Aim on a player below')}
                        </strong>
                      </p>
                      {hunterMayHoldFire && livingHunterAim && (
                        <button
                          type="button"
                          onClick={() => onGmAction({ type: 'HUNTER_AIM', playerId: null })}
                          className="h-10 px-3 rounded-lg text-sm font-medium text-ash hover:text-parchment"
                        >
                          {t('Nobody tonight')}
                        </button>
                      )}
                    </div>
                  )}

                  {currentNightRole === 'werewolf' &&
                    (noWolfKillTonight ? (
                      <p className="mt-3 pt-3 border-t border-hairline text-sm text-amberlamp">
                        {t('First night: the pack only opens its eyes to recognise one another. No victim tonight.')}
                      </p>
                    ) : (
                      <div className="mt-3 pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-sm text-ash">
                        <p>
                          {t('Victim:')}{' '}
                          <strong className={wolfVictim ? 'text-crimson-ink' : 'text-parchment'}>
                            {wolfVictim ? wolfVictim.name : t('tap Target on a player below')}
                          </strong>
                        </p>
                        {pn.wolfTargetId && (
                          <button
                            type="button"
                            onClick={() => onGmAction({ type: 'WOLF_TARGET', playerId: null })}
                            className="h-10 px-3 rounded-lg text-sm font-medium text-ash hover:text-parchment"
                          >
                            {t('Nobody tonight')}
                          </button>
                        )}
                        {lg && state.round === 1 && tableRule(state, 'littleGirlPeeksFromNight2') && (
                          <span className="text-xs text-ash">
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
                                ? 'bg-crimson-deep text-parchment border-crimson-deep'
                                : 'bg-obsidian border-crimson/40 text-crimson-ink hover:bg-crimson/10'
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
                                ? 'bg-crimson-deep text-parchment border-crimson-deep'
                                : 'bg-obsidian border-crimson/40 text-crimson-ink hover:bg-crimson/10 disabled:border-hairline disabled:text-ash disabled:cursor-not-allowed'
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
                        <div className="mt-3 pt-3 border-t border-hairline space-y-2 text-sm text-ash">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p>
                              {t('Werewolf victim:')}{' '}
                              <strong
                                className={
                                  wolfVictim && !shieldBlocksHeal && !(pn.infect && !pn.littleGirlCaught)
                                    ? 'text-crimson-ink'
                                    : 'text-parchment'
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
                                  ? 'bg-sage text-obsidian border-sage font-semibold'
                                  : 'bg-obsidian border-sage/50 text-sage-ink hover:bg-sage/15 disabled:border-hairline disabled:text-ash disabled:hover:bg-obsidian disabled:cursor-not-allowed'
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
                                  ? 'text-amberlamp'
                                  : 'text-ash'
                              }
                            >
                              {victimGuidance}
                            </p>
                          )}
                          {healReason && <p className="text-amberlamp">{healReason}</p>}
                          <div className="flex items-center justify-between gap-2 min-h-10">
                            <p>
                              {t('Poison:')}{' '}
                              <span className="text-parchment">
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
                                className="h-10 px-3 rounded-lg text-sm font-medium text-plum-ink hover:bg-plum/15"
                              >
                                {t('Clear poison')}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                </div>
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
            <section className="bg-slateink border border-crimson/60 rounded-2xl p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-xl font-semibold text-parchment flex items-center gap-2">
                  {isHunter ? (
                    <Crosshair aria-hidden="true" className="w-5 h-5 text-crimson-ink shrink-0" />
                  ) : isScapegoatVoters ? (
                    <Users aria-hidden="true" className="w-5 h-5 text-amberlamp shrink-0" />
                  ) : (
                    <Crown aria-hidden="true" className="w-5 h-5 text-amberlamp shrink-0" />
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
                    className="h-10 px-3 rounded-lg bg-obsidian border border-hairline hover:border-amberlamp/50 text-sm text-parchment shrink-0"
                  >
                    {t('Hold fire')}
                  </button>
                )}
                {canDestroyBadge && (
                  <button
                    type="button"
                    onClick={() => onGmAction({ type: 'CAPTAIN_DESTROY_BADGE' })}
                    className="h-10 px-3 rounded-lg bg-obsidian border border-hairline hover:border-amberlamp/50 text-sm text-parchment shrink-0"
                  >
                    {t('Tear up the badge')}
                  </button>
                )}
                {isScapegoatVoters && (
                  <button
                    type="button"
                    onClick={() => onGmAction({ type: 'SCAPEGOAT_SET_VOTERS', voterIds: scapegoatPicks })}
                    className="h-10 px-4 rounded-lg bg-amberlamp text-obsidian font-semibold text-sm hover:brightness-110 shrink-0"
                  >
                    {t('Save voters')}
                  </button>
                )}
              </div>
              <p className="text-sm text-ash">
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
                  <h3 className="text-sm font-semibold text-ash">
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
        <section className="bg-slateink border border-amberlamp/40 rounded-2xl p-5 space-y-4">
          <h2 className="font-serif text-xl font-semibold text-parchment flex items-center gap-2">
            {electing ? (
              <Crown aria-hidden="true" className="w-5 h-5 text-amberlamp shrink-0" />
            ) : (
              <Sun aria-hidden="true" className="w-5 h-5 text-amberlamp shrink-0" />
            )}
            {electing
              ? t('Day {round}: elect a Captain', { round: state.round })
              : t('Day {round}: debate and vote', { round: state.round })}
          </h2>
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-ash">{t('Last night')}</h3>
            {dawnLines.length > 0 && (
              <p className="text-sm text-ash">
                {revealOnDeath
                  ? t('Name the dead and turn their cards face up. Keep how they died to yourself.')
                  : t('Read only the names. Their cards and the causes are for you: players see just who died.')}
              </p>
            )}
            {dawnLines.length > 0 ? (
              deathList
            ) : (
              <p className="text-sm text-sage-ink font-medium">{t('A peaceful night. Nobody died.')}</p>
            )}
          </div>
          {electing ? (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-sm text-ash">
                {captainVoteWeight === 2
                  ? t('The village elects a Captain, whose vote counts double. Tap Make Captain on the winner.')
                  : captainVoteWeight === 1.5
                    ? t('The village elects a Captain, whose vote counts 1.5x. Tap Make Captain on the winner.')
                    : t('The village elects a Captain, who breaks tied votes. Tap Make Captain on the winner.')}
              </p>
              <button
                type="button"
                onClick={() => onGmAction({ type: 'SKIP_CAPTAIN' })}
                className="h-10 px-3 rounded-lg bg-obsidian border border-hairline hover:border-amberlamp/50 text-sm text-parchment"
              >
                {t('Play without a Captain')}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-ash">
                {t('Let the village debate, then count the vote below or tap Lynch on the player voted out.')}
              </p>
              {state.ravenMark && (
                <p className="text-sm text-amberlamp">
                  {t('“The Raven has marked {name}: two votes against them today.”', { name: state.ravenMark })}
                </p>
              )}
              {state.scapegoatVoters !== null && (() => {
                const allowed = players.filter((p) => p.alive && !p.revealed && state.scapegoatVoters!.includes(p.id));
                return (
                  <p className="text-sm text-amberlamp">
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
                      ? 'bg-amberlamp text-obsidian border-amberlamp font-semibold'
                      : 'bg-obsidian border-hairline text-parchment hover:border-amberlamp/50'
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
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5" aria-label={t('Players')}>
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
              className={`border rounded-xl p-3 flex items-center justify-between gap-2.5 ${
                !p.alive
                  ? 'bg-obsidian border-hairline'
                  : isWolfTarget
                    ? 'bg-crimson/5 border-crimson'
                    : isPoisonTarget
                      ? 'bg-plum/5 border-plum'
                      : wakesNow
                        ? 'bg-slateink border-amberlamp/60'
                        : 'bg-slateink border-hairline'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={roleDef.img}
                  alt=""
                  className={`w-10 h-13 rounded-md object-cover border border-hairline shrink-0 ${
                    !p.alive ? 'grayscale brightness-50' : ''
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`font-medium text-sm truncate ${!p.alive ? 'line-through text-ash' : 'text-parchment'}`}
                    >
                      {p.name}
                    </span>
                    {p.isCaptain && <Crown aria-label={t('Captain')} className="w-3.5 h-3.5 text-amberlamp shrink-0" />}
                    {p.loverId && <Heart aria-label={t('Lover')} className="w-3.5 h-3.5 text-plum-ink shrink-0" />}
                    {p.charmed && p.alive && (
                      <span className="px-1.5 py-0.5 rounded bg-plum/15 text-plum-ink text-xs">{t('Charmed')}</span>
                    )}
                    {p.revealed && p.alive && (
                      <span className="px-1.5 py-0.5 rounded bg-obsidian border border-hairline text-ash text-xs">
                        {t('Spared · no vote')}
                      </span>
                    )}
                    {state.phase === 'DAY_DEBATE' &&
                      state.scapegoatVoters !== null &&
                      p.alive &&
                      !p.revealed &&
                      !state.scapegoatVoters.includes(p.id) && (
                        <span className="px-1.5 py-0.5 rounded bg-obsidian border border-hairline text-ash text-xs">
                          {t('Barred · no vote')}
                        </span>
                      )}
                    {isWard && currentNightRole !== 'defender' && (
                      <Shield aria-label={t('Protected tonight')} className="w-3.5 h-3.5 text-sage-ink shrink-0" />
                    )}
                    {wakesNow && (
                      <span className="px-1.5 py-0.5 rounded bg-amberlamp/15 text-amberlamp text-xs font-medium">
                        {t('Wakes now')}
                      </span>
                    )}
                    {!p.connected && (
                      <span className="flex items-center gap-1 text-xs text-ash shrink-0">
                        <WifiOff aria-hidden="true" className="w-3 h-3" />
                        {t('offline')}
                      </span>
                    )}
                  </div>
                  <div className={`text-[13px] truncate ${isWolf(p) && p.alive ? 'text-crimson-ink' : 'text-ash'}`}>
                    {role(p.role)}
                    {p.wolfSide ? ` · ${hasOwnPower(state, p) ? t('with the pack') : t('pack (no power)')}` : ''}
                    {gm.wildChildModelId === p.id ? ` · ${t('role model')}` : ''}
                    {hunterPreAims && gm.hunterAimId === p.id && p.alive ? ` · ${t('Hunter target')}` : ''}
                    {!p.alive ? ` · ${t('dead')}` : ''}
                  </div>
                </div>
              </div>

              {p.alive && (
                <div className="shrink-0 flex items-center gap-1.5 flex-wrap justify-end">
                  {state.phase === 'DEAL' && (
                    <span className={`text-sm flex items-center gap-1 ${looked ? 'text-sage-ink' : 'text-ash'}`}>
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
                            ? 'bg-plum-deep text-parchment border-plum-deep'
                            : 'bg-obsidian border-hairline hover:border-plum text-parchment'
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
                          ? 'bg-amberlamp text-obsidian border-amberlamp font-semibold'
                          : 'bg-obsidian border-amberlamp/40 hover:bg-amberlamp/15 text-amberlamp'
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
                            ? 'bg-sage text-obsidian border-sage font-semibold'
                            : 'bg-obsidian border-sage/50 hover:bg-sage/15 text-sage-ink disabled:border-hairline disabled:text-ash disabled:hover:bg-obsidian disabled:cursor-not-allowed'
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
                          ? 'bg-amberlamp text-obsidian border-amberlamp font-semibold'
                          : 'bg-obsidian border-amberlamp/40 hover:bg-amberlamp/15 text-amberlamp'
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
                          ? 'bg-crimson-deep text-parchment border-crimson-deep'
                          : 'bg-obsidian border-crimson/40 hover:bg-crimson/15 text-crimson-ink'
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
                          ? 'bg-crimson-deep text-parchment border-crimson-deep'
                          : 'bg-obsidian border-crimson/40 hover:bg-crimson/15 text-crimson-ink'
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
                          ? 'bg-amberlamp text-obsidian border-amberlamp font-semibold'
                          : 'bg-obsidian border-amberlamp/40 hover:bg-amberlamp/15 text-amberlamp'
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
                          ? 'bg-plum-deep text-parchment border-plum-deep'
                          : 'bg-obsidian border-plum/40 hover:bg-plum/15 text-plum-ink'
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
                          ? 'bg-crimson-deep text-parchment border-crimson-deep'
                          : 'bg-obsidian border-crimson/40 hover:bg-crimson/15 text-crimson-ink'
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
                          ? 'bg-crimson-deep text-parchment border-crimson-deep'
                          : 'bg-obsidian border-crimson/40 hover:bg-crimson/15 text-crimson-ink'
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
                          ? 'bg-plum-deep text-parchment border-plum-deep'
                          : 'bg-obsidian border-plum/40 hover:bg-plum/15 text-plum-ink disabled:border-hairline disabled:text-ash disabled:hover:bg-obsidian disabled:cursor-not-allowed'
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
                          ? 'bg-sage text-obsidian border-sage font-semibold'
                          : 'bg-obsidian border-hairline hover:border-amberlamp/50 text-parchment'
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
                      className={`${chip} bg-obsidian border-crimson/50 text-crimson-ink hover:bg-crimson/10`}
                    >
                      {gm.pendingResolutions[0].type === 'HUNTER_SHOT' ? t('Shoot') : t('Make Captain')}
                    </button>
                  )}
                  {state.phase === 'DAY_DEBATE' && tableRule(state, 'wolfSelfDestruct') && isWolf(p) && (
                    <button
                      type="button"
                      onClick={() => askSelfDestruct(p)}
                      className={`${chip} bg-obsidian border-crimson/40 hover:bg-crimson/10 text-crimson-ink`}
                    >
                      {t('Self-destruct')}
                    </button>
                  )}
                  {state.phase === 'DAY_DEBATE' && electing && (
                    <button
                      type="button"
                      onClick={() => onGmAction({ type: 'TOGGLE_CAPTAIN', playerId: p.id })}
                      className={`${chip} bg-obsidian border-amberlamp/40 hover:bg-amberlamp/15 text-amberlamp`}
                    >
                      <Crown className="w-3.5 h-3.5" />
                      {t('Make Captain')}
                    </button>
                  )}
                  {state.phase === 'DAY_DEBATE' && !electing && (
                    <button
                      type="button"
                      onClick={() => askLynch(p)}
                      className={`${chip} bg-obsidian border-crimson/40 hover:bg-crimson/10 text-crimson-ink`}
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

      {state.phase === 'DAY_DEBATE' && !electing && (
        <div className="flex flex-wrap justify-center gap-2">
          {allowNoLynch && (
            <button
              type="button"
              onClick={() => askNobodyOut('skip')}
              className="h-11 px-4 rounded-lg text-sm font-medium text-ash hover:text-parchment flex items-center gap-1.5"
            >
              <Moon className="w-4 h-4 text-amberlamp" />
              {t('The village spares everyone')}
            </button>
          )}
          <button
            type="button"
            onClick={() => askNobodyOut('tie')}
            className="h-11 px-4 rounded-lg text-sm font-medium text-ash hover:text-parchment flex items-center gap-1.5"
          >
            <Moon className="w-4 h-4 text-amberlamp" />
            {t('Tie vote: nobody is out')}
          </button>
        </div>
      )}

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
            <p className="font-serif text-2xl font-semibold text-parchment text-center">{shown.heading}</p>
            {shown.verdict ? (
              <div
                className={`px-8 py-6 rounded-2xl border-2 text-center ${
                  shown.verdict.wolf
                    ? 'bg-crimson/15 border-crimson/60 text-crimson-ink'
                    : 'bg-sage/15 border-sage/60 text-sage-ink'
                }`}
              >
                <p className="font-serif text-3xl font-bold">{shown.verdict.label}</p>
              </div>
            ) : (
              <div className="flex gap-4 justify-center">
                {(shown.cards ?? []).map((c, i) => (
                  <figure key={i} className="text-center space-y-2">
                    <img
                      src={ROLES[c.role].img}
                      alt=""
                      className={`${(shown.cards?.length ?? 0) > 1 ? 'w-36' : 'w-56'} aspect-[3/4] rounded-xl object-cover border border-hairline`}
                    />
                    <figcaption
                      className={`font-serif text-xl font-semibold ${c.role === 'werewolf' || c.role === 'accursed_wolf_father' ? 'text-crimson-ink' : 'text-parchment'}`}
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
              className="h-12 px-6 rounded-xl bg-slateink border border-hairline text-sm font-medium text-parchment flex items-center gap-2"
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
          className={`fixed inset-x-0 bottom-0 z-30 bg-obsidian/95 border-t border-hairline px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ${
            pending ? '' : 'sm:hidden'
          }`}
        >
          <div className="max-w-5xl mx-auto">
            {pending ? (
              <div role="alertdialog" aria-labelledby="confirm-title" className="space-y-2.5">
                <h2 id="confirm-title" className="font-serif text-lg font-semibold text-parchment">
                  {pending.title}
                </h2>
                {pending.detail && <p className="text-sm text-ash">{pending.detail}</p>}
                {pending.lines && (
                  <ul className="space-y-0.5">
                    {pending.lines.map((l, i) => (
                      <li key={i} className="text-sm text-parchment">
                        {l}
                      </li>
                    ))}
                  </ul>
                )}
                {pending.warnings && pending.warnings.length > 0 && (
                  <ul className="space-y-0.5">
                    {pending.warnings.map((w, i) => (
                      <li key={i} className="text-sm text-amberlamp flex items-center gap-1.5">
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
                    className="h-12 px-5 rounded-xl bg-slateink border border-hairline text-sm font-medium text-parchment"
                  >
                    {t('Cancel')}
                  </button>
                  <button
                    type="button"
                    autoFocus
                    onClick={confirm}
                    className={`flex-1 h-12 px-5 rounded-xl font-semibold text-sm ${
                      pending.tone === 'crimson' ? 'bg-crimson-deep text-parchment' : 'bg-amberlamp text-obsidian'
                    }`}
                  >
                    {pending.confirmLabel}
                  </button>
                </div>
              </div>
            ) : (
              currentNightRole && (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex items-center gap-3">
                    <p className="text-sm text-ash min-w-0 truncate">
                      <span className="font-mono text-amberlamp tabular-nums">
                        {gm.nightStepIndex + 1}/{gm.nightQueue.length}
                      </span>{' '}
                      <span className="text-parchment font-medium">
                        {stepInfo(currentNightRole, gm.witchPotions, t, role).name}
                      </span>
                    </p>
                    {seatRequestCount > 0 && (
                      <button
                        type="button"
                        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                        className="h-9 px-2.5 rounded-lg bg-amberlamp/15 border border-amberlamp/50 text-amberlamp text-sm font-medium flex items-center gap-1.5 shrink-0"
                      >
                        <Smartphone aria-hidden="true" className="w-3.5 h-3.5" />
                        {t('{count} waiting', { count: seatRequestCount })}
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={nextStep}
                    disabled={waitLeft > 0}
                    className="h-12 px-5 rounded-xl bg-amberlamp text-obsidian font-semibold text-sm flex items-center gap-1.5 shrink-0 disabled:bg-slatehover disabled:text-ash tabular-nums"
                  >
                    {waitLeft > 0
                      ? t('Hold {seconds}s', { seconds: waitLeft })
                      : isLastStep
                        ? t('Reveal Dawn')
                        : t('Next Role')}
                    <ArrowRight className="w-4 h-4" />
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
