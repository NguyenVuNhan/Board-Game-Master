import { useEffect, useRef, useState } from 'react';
import { Check, Moon } from 'lucide-react';
import type { ActView, GmAction, MyTurn, NightStep, PlayerAction, RoleId, TableRules } from '../../shared/types';
import { useT } from '../lib/i18n';

interface NightTurnProps {
  turn: Extract<MyTurn, { kind: 'sleep' } | { kind: 'act' }>;
  round: number;
  tableRules: TableRules;
  onAction: (a: PlayerAction) => void;
}

const SINGLE_TARGET_STEPS = new Set<NightStep>([
  'seer',
  'defender',
  'wild_child',
  'raven',
  'big_bad_wolf',
  'white_werewolf',
  'hunter',
]);

const NULLABLE_SINGLE_STEPS = new Set<NightStep>(['raven', 'big_bad_wolf', 'white_werewolf']);

function buildSingleTargetAction(step: NightStep, playerId: string | null): GmAction | null {
  switch (step) {
    case 'seer':
      return playerId ? { type: 'SEER_INSPECT', playerId } : null;
    case 'defender':
      return playerId ? { type: 'DEFENDER_PROTECT', playerId } : null;
    case 'wild_child':
      return playerId ? { type: 'WILD_CHILD_MODEL', playerId } : null;
    case 'raven':
      return { type: 'RAVEN_MARK', playerId };
    case 'big_bad_wolf':
      return { type: 'BIG_BAD_TARGET', playerId };
    case 'white_werewolf':
      return { type: 'WHITE_WOLF_TARGET', playerId };
    case 'hunter':
      return { type: 'HUNTER_AIM', playerId };
    default:
      return null;
  }
}

export function NightTurn({ turn, round, tableRules, onAction }: NightTurnProps) {
  const { t, role } = useT();
  const lastVibratedSeqRef = useRef<number | null>(null);
  const sleepTappedSeqRef = useRef<number | null>(null);

  const [wolfCaught, setWolfCaught] = useState(false);
  const [wolfInfect, setWolfInfect] = useState(false);
  const [wolfHoundChoice, setWolfHoundChoice] = useState<boolean | null>(null);
  const [thiefKept, setThiefKept] = useState(false);

  useEffect(() => {
    if (lastVibratedSeqRef.current === turn.seq) return;
    lastVibratedSeqRef.current = turn.seq;
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(30);
      } catch {
        // Ignore vibrate errors
      }
    }
  }, [turn.seq]);

  useEffect(() => {
    setWolfCaught(false);
    setWolfInfect(false);
    setWolfHoundChoice(null);
    setThiefKept(false);
  }, [turn.seq]);

  if (turn.kind === 'sleep') {
    return (
      <button
        type="button"
        aria-label={t('Tap to continue')}
        onClick={() => {
          if (sleepTappedSeqRef.current === turn.seq) return;
          sleepTappedSeqRef.current = turn.seq;
          onAction({ type: 'NIGHT_DONE', seq: turn.seq });
        }}
        className="fixed inset-0 z-40 bg-black cursor-default focus:outline-none"
      />
    );
  }

  const { seq, step, done, view } = turn;
  const isNoWolfKillNight1 = step === 'werewolf' && round === 1 && Boolean(tableRules.noWolfKillNight1);
  const isWolfPackKill = step === 'werewolf' && !isNoWolfKillNight1;
  const allowNullSingle = NULLABLE_SINGLE_STEPS.has(step) || (step === 'hunter' && Boolean(tableRules.hunterMayHoldFire));

  const stepTitle =
    step === 'lovers' ? t('Lovers') : step === 'charmed' ? t('Charmed') : role(step as RoleId);

  const stepInstruction = (() => {
    if (isNoWolfKillNight1) {
      return t('Recognize your pack. No kill on Night 1.');
    }
    switch (step) {
      case 'seer':
        return t('Choose one player to inspect.');
      case 'defender':
        return t('Choose one player to protect tonight.');
      case 'wild_child':
        return t('Choose your role model.');
      case 'raven':
        return t('Choose a player to mark with two extra votes tomorrow.');
      case 'big_bad_wolf':
        return t('Choose a second victim.');
      case 'white_werewolf':
        return t('Choose a werewolf to eliminate, or pass.');
      case 'hunter':
        return t('Choose who you will shoot if you die.');
      case 'cupid':
        return t('Choose two players to fall in love.');
      case 'piper':
        return t('Choose players to charm.');
      case 'witch':
        return t('Decide whether to use a potion tonight.');
      case 'thief':
        return t('Choose a spare card to take, or keep your card.');
      case 'wolf_hound':
        return t('Choose your allegiance for the rest of the game.');
      case 'werewolf':
        return t('Choose tonight’s victim with your pack.');
      case 'lovers':
        return t('Open your eyes and see your Lover.');
      case 'charmed':
        return t('Open your eyes and see who else is charmed.');
      case 'sister':
        return t('Open your eyes and recognize your sister.');
      case 'brother':
        return t('Open your eyes and recognize your brothers.');
      case 'stuttering_judge':
        return t('Open your eyes so the table knows you are awake.');
      default:
        return t('Take your turn, then confirm.');
    }
  })();

  const sendAct = (action: GmAction) => {
    if (done) return;
    onAction({ type: 'NIGHT_ACT', seq, action });
  };

  const sendPackPick = (targetId: string | null, caught: boolean, infect: boolean) => {
    if (done) return;
    onAction({ type: 'PACK_PICK', seq, targetId, caught, infect });
  };

  const renderTargetButton = (
    target: { id: string; name: string },
    selected: boolean,
    onSelect: () => void,
    tone: 'accent' | 'danger' | 'charm' = 'accent'
  ) => {
    const selectedCls =
      tone === 'danger'
        ? 'bg-danger/20 border-danger text-ink font-semibold'
        : tone === 'charm'
          ? 'bg-charm/20 border-charm text-ink font-semibold'
          : 'bg-accent/20 border-accent text-ink font-semibold';
    return (
      <button
        key={target.id}
        type="button"
        disabled={done}
        aria-pressed={selected}
        onClick={onSelect}
        className={`min-h-12 px-3.5 py-2.5 rounded-2xl border text-sm text-left flex items-center justify-between gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed ${
          selected ? selectedCls : 'bg-raised border-transparent text-ink hover:bg-line'
        }`}
      >
        <span className="truncate">{target.name}</span>
        {selected && <Check aria-hidden="true" className="w-4 h-4 shrink-0" />}
      </button>
    );
  };

  const renderSingleTargetPicker = (v: ActView) => (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2.5">
        {v.targets.map((target) =>
          renderTargetButton(target, v.choice === target.id, () => {
            const action = buildSingleTargetAction(step, target.id);
            if (action) sendAct(action);
          })
        )}
      </div>
      {allowNullSingle && (
        <button
          type="button"
          disabled={done}
          aria-pressed={v.choice === null}
          onClick={() => {
            const action = buildSingleTargetAction(step, null);
            if (action) sendAct(action);
          }}
          className={`w-full min-h-11 px-4 rounded-2xl border text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed ${
            v.choice === null
              ? 'bg-accent/20 border-accent text-ink font-semibold'
              : 'bg-raised border-transparent text-muted hover:text-ink hover:bg-line'
          }`}
        >
          {t('Nobody')}
        </button>
      )}
      {step === 'seer' && v.seerResult && (
        <div role="status" className="rounded-2xl bg-raised border border-accent/40 p-3.5 text-sm space-y-0.5">
          <p className="font-semibold text-ink">{v.seerResult.name}</p>
          <p className={v.seerResult.wolf ? 'text-danger-ink font-medium' : 'text-good-ink font-medium'}>
            {v.seerResult.role !== null
              ? role(v.seerResult.role)
              : v.seerResult.wolf
                ? t('Werewolf')
                : t('Not a werewolf')}
          </p>
        </div>
      )}
    </div>
  );

  const renderMultiTogglePicker = (v: ActView, actionType: 'CUPID_TOGGLE' | 'PIPER_TOGGLE') => {
    const picks = v.picks ?? [];
    return (
      <div className="grid grid-cols-2 gap-2.5">
        {v.targets.map((target) =>
          renderTargetButton(
            target,
            picks.includes(target.id),
            () => sendAct({ type: actionType, playerId: target.id }),
            'charm'
          )
        )}
      </div>
    );
  };

  const renderWitchPicker = (v: ActView) => {
    const witch = v.witch;
    if (!witch) return null;
    return (
      <div className="space-y-4">
        <p className="text-sm text-ink/90 bg-raised rounded-2xl px-4 py-3">
          {witch.victimName
            ? t('Attacked tonight: {name}', { name: witch.victimName })
            : t('You do not learn who was attacked.')}
        </p>

        {witch.healLeft && witch.victimName !== null && (
          <button
            type="button"
            disabled={done}
            aria-pressed={witch.healed}
            onClick={() => sendAct({ type: 'WITCH_TOGGLE_HEAL' })}
            className={`w-full min-h-12 px-4 rounded-2xl border text-sm font-semibold flex items-center justify-between transition disabled:opacity-50 disabled:cursor-not-allowed ${
              witch.healed
                ? 'bg-good/20 border-good text-good-ink'
                : 'bg-raised border-transparent text-ink hover:bg-line'
            }`}
          >
            <span>{witch.healed ? t('Healing') : t('Use heal potion')}</span>
            {witch.healed && <Check aria-hidden="true" className="w-4 h-4 shrink-0" />}
          </button>
        )}

        {witch.poisonLeft && (
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-muted">{t('Poison')}</p>
            <div className="grid grid-cols-2 gap-2.5">
              {v.targets.map((target) =>
                renderTargetButton(
                  target,
                  witch.poisonId === target.id,
                  () => sendAct({ type: 'WITCH_SET_POISON', playerId: target.id }),
                  'charm'
                )
              )}
            </div>
            <button
              type="button"
              disabled={done}
              aria-pressed={witch.poisonId === null}
              onClick={() => sendAct({ type: 'WITCH_SET_POISON', playerId: null })}
              className={`w-full min-h-11 px-4 rounded-2xl border text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed ${
                witch.poisonId === null
                  ? 'bg-charm/20 border-charm text-ink font-semibold'
                  : 'bg-raised border-transparent text-muted hover:text-ink hover:bg-line'
              }`}
            >
              {t('No poison')}
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderThiefPicker = (v: ActView) => {
    const spares = v.spares ?? [];
    return (
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2.5">
          {spares.map((spareRole, idx) => (
            <button
              key={`${spareRole}-${idx}`}
              type="button"
              disabled={done}
              onClick={() => {
                setThiefKept(false);
                sendAct({ type: 'THIEF_SWAP', spareIndex: idx });
              }}
              className="min-h-14 px-3.5 py-3 rounded-2xl bg-raised border border-transparent hover:bg-line text-sm font-semibold text-ink text-center transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {role(spareRole)}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={done}
          aria-pressed={thiefKept}
          onClick={() => setThiefKept(true)}
          className={`w-full min-h-11 px-4 rounded-2xl border text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed ${
            thiefKept
              ? 'bg-accent/20 border-accent text-ink font-semibold'
              : 'bg-raised border-transparent text-muted hover:text-ink hover:bg-line'
          }`}
        >
          {t('Keep my card')}
        </button>
      </div>
    );
  };

  const renderWolfHoundPicker = () => (
    <div className="space-y-2.5">
      {[
        { wolf: true, label: t('Run with the Werewolves'), tone: 'danger' as const },
        { wolf: false, label: t('Stay with the village'), tone: 'accent' as const },
      ].map((opt) => {
        const selected = wolfHoundChoice === opt.wolf;
        const selectedCls =
          opt.tone === 'danger'
            ? 'bg-danger/20 border-danger text-ink font-semibold'
            : 'bg-good/20 border-good text-good-ink font-semibold';
        return (
          <button
            key={String(opt.wolf)}
            type="button"
            disabled={done}
            aria-pressed={selected}
            onClick={() => {
              setWolfHoundChoice(opt.wolf);
              sendAct({ type: 'WOLF_HOUND_CHOOSE', wolf: opt.wolf });
            }}
            className={`w-full min-h-12 px-4 rounded-2xl border text-sm flex items-center justify-between transition disabled:opacity-50 disabled:cursor-not-allowed ${
              selected ? selectedCls : 'bg-raised border-transparent text-ink hover:bg-line'
            }`}
          >
            <span>{opt.label}</span>
            {selected && <Check aria-hidden="true" className="w-4 h-4 shrink-0" />}
          </button>
        );
      })}
    </div>
  );

  const renderWolfPackPicker = (v: ActView) => {
    const pack = v.pack;
    return (
      <div className="space-y-3.5">
        {pack?.canCatch && (
          <button
            type="button"
            disabled={done}
            role="switch"
            aria-checked={wolfCaught}
            onClick={() => {
              const next = !wolfCaught;
              setWolfCaught(next);
              sendPackPick(v.choice, next, wolfInfect);
            }}
            className={`w-full min-h-11 px-4 rounded-2xl border text-sm font-medium flex items-center justify-between transition disabled:opacity-50 disabled:cursor-not-allowed ${
              wolfCaught
                ? 'bg-danger/20 border-danger text-danger-ink font-semibold'
                : 'bg-raised border-transparent text-ink hover:bg-line'
            }`}
          >
            <span>{t('We caught someone peeking')}</span>
            {wolfCaught && <Check aria-hidden="true" className="w-4 h-4 shrink-0" />}
          </button>
        )}

        {pack?.canInfect && (
          <button
            type="button"
            disabled={done}
            role="switch"
            aria-checked={wolfInfect}
            onClick={() => {
              const next = !wolfInfect;
              setWolfInfect(next);
              sendPackPick(v.choice, wolfCaught, next);
            }}
            className={`w-full min-h-11 px-4 rounded-2xl border text-sm font-medium flex items-center justify-between transition disabled:opacity-50 disabled:cursor-not-allowed ${
              wolfInfect
                ? 'bg-accent/20 border-accent text-accent-ink font-semibold'
                : 'bg-raised border-transparent text-ink hover:bg-line'
            }`}
          >
            <span>{t('Infect instead of kill')}</span>
            {wolfInfect && <Check aria-hidden="true" className="w-4 h-4 shrink-0" />}
          </button>
        )}

        {/* Switches sit above the victims: a lone wolf's tap on a victim settles the pack at once. */}
        <div className="grid grid-cols-2 gap-2.5">
          {v.targets.map((target) =>
            renderTargetButton(
              target,
              v.choice === target.id,
              () => sendPackPick(target.id, wolfCaught, wolfInfect),
              'danger'
            )
          )}
        </div>

        {pack && pack.picks.length > 0 && (
          <ul className="space-y-1 text-xs text-muted bg-raised/70 rounded-2xl px-3.5 py-2.5">
            {pack.picks.map((p) => (
              <li key={p.wolf}>
                {t('{wolf}: {target}', { wolf: p.wolf, target: p.target ?? t('Nobody') })}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  const doneDisabled = done || (step === 'cupid' && (view.picks?.length ?? 0) < 2);

  return (
    <div className="fixed inset-0 z-40 bg-ground overflow-y-auto px-4 py-6">
      <div className="max-w-md mx-auto min-h-full flex flex-col justify-between gap-6">
        <div className="bg-surface rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Moon aria-hidden="true" className="w-5 h-5 text-accent-ink shrink-0" />
            <div>
              <p className="text-xs font-semibold text-muted">{t('Night {round}', { round })}</p>
              <h1 className="font-display text-xl font-extrabold text-ink">{stepTitle}</h1>
            </div>
          </div>

          <p className="text-sm text-muted">{stepInstruction}</p>

          {SINGLE_TARGET_STEPS.has(step) && renderSingleTargetPicker(view)}
          {step === 'cupid' && renderMultiTogglePicker(view, 'CUPID_TOGGLE')}
          {step === 'piper' && renderMultiTogglePicker(view, 'PIPER_TOGGLE')}
          {step === 'witch' && renderWitchPicker(view)}
          {step === 'thief' && renderThiefPicker(view)}
          {step === 'wolf_hound' && renderWolfHoundPicker()}
          {isWolfPackKill && renderWolfPackPicker(view)}

          {done && (
            <p role="status" className="text-sm font-semibold text-accent-ink text-center pt-1">
              {isWolfPackKill ? t('The pack has chosen.') : t('Close your eyes.')}
            </p>
          )}
        </div>

        {!isWolfPackKill && (
          <button
            type="button"
            disabled={doneDisabled}
            onClick={() => onAction({ type: 'NIGHT_DONE', seq })}
            className="w-full h-14 rounded-2xl bg-accent hover:bg-accent-deep text-white font-bold text-base transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {t('Done')}
          </button>
        )}
      </div>
    </div>
  );
}
