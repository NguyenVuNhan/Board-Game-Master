import { useState } from 'react';
import { KeyRound, Moon, Users } from 'lucide-react';
import { CARD_BACK_IMG, ROLES } from '../../shared/roles';
import { clearHistory, readHistory, type PastGame } from '../lib/history';
import { useT } from '../lib/i18n';
import type { GameMode } from '../../shared/types';
import type { JoinOptions } from '../hooks/useRoom';

interface HomeViewProps {
  initialRoomCode?: string;
  onEnterRoom: (roomCode: string, playerName: string, options: JoinOptions) => void;
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `MH-${out}`;
}

/** The name typed last time, so returning players don't retype it every game. */
const LAST_NAME_KEY = 'mh_last_name';

function readLastName() {
  try {
    return localStorage.getItem(LAST_NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

function rememberName(name: string) {
  try {
    localStorage.setItem(LAST_NAME_KEY, name);
  } catch {
    // Ignore storage errors (private mode, quota)
  }
}

const inputCls =
  'w-full h-12 bg-ground border border-line focus:border-accent rounded-2xl px-3.5 text-base text-ink placeholder:text-muted outline-none';

export function HomeView({ initialRoomCode = '', onEnterRoom }: HomeViewProps) {
  const { t } = useT();
  const [name, setName] = useState(readLastName);
  const [code, setCode] = useState(initialRoomCode.toUpperCase());
  // Arriving from an invite link or QR means "join this room": hosting becomes the side door.
  const invited = Boolean(initialRoomCode);
  const [recovering, setRecovering] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [mode, setMode] = useState<GameMode>('GM');

  const cleanName = name.trim();
  const cleanCode = code.trim().toUpperCase();

  const join = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cleanName || !cleanCode) return;
    rememberName(cleanName);
    onEnterRoom(cleanCode, cleanName, { intent: 'join' });
  };

  const host = () => {
    if (cleanName) rememberName(cleanName);
    onEnterRoom(generateRoomCode(), cleanName || t('Game Master'), { intent: 'create', mode });
  };

  const recover = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cleanCode || !recoveryCode.trim()) return;
    onEnterRoom(cleanCode, cleanName || t('Game Master'), { intent: 'join', recoveryCode: recoveryCode.trim() });
  };

  const nameField = (
    <div className="space-y-1.5">
      <label htmlFor="display-name" className="block text-sm font-medium text-ink">
        {t('Your name')}
      </label>
      <input
        id="display-name"
        type="text"
        autoComplete="nickname"
        autoFocus={invited}
        maxLength={18}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t('e.g. Alex')}
        className={inputCls}
      />
    </div>
  );

  return (
    <div className="max-w-md mx-auto mt-4 sm:mt-10 space-y-6">
      <div className="text-center space-y-3">
        <div className="w-36 sm:w-44 mx-auto rounded-2xl overflow-hidden shadow-glow -rotate-3 ring-1 ring-accent/40">
          <img src={CARD_BACK_IMG} alt="" className="w-full aspect-[3/4] object-cover" />
        </div>
        {invited ? (
          <>
            <h1 className="font-display text-4xl font-extrabold text-ink">
              {t('Join')} <span className="tabular-nums text-accent-ink">{cleanCode}</span>
            </h1>
            <p className="text-sm text-muted">{t("You've been invited to a game of Miller's Hollow.")}</p>
          </>
        ) : (
          <>
            <h1 className="font-display text-4xl font-extrabold text-ink">Miller's Hollow</h1>
            <p className="text-sm text-muted">{t('One phone runs the night. Everyone else holds a secret card.')}</p>
          </>
        )}
      </div>

      {invited ? (
        <div className="bg-surface border border-transparent rounded-3xl p-5 space-y-4">
          {!recovering ? (
            <form onSubmit={join} className="space-y-4">
              {nameField}
              <button
                type="submit"
                disabled={!cleanName}
                className="w-full h-12 rounded-2xl bg-accent text-white font-semibold text-base hover:brightness-110 disabled:bg-line disabled:text-muted disabled:cursor-not-allowed transition flex items-center justify-center gap-2"
              >
                <Users className="w-4 h-4" />
                {t('Join the game')}
              </button>
            </form>
          ) : (
            <form onSubmit={recover} className="space-y-3">
              <h2 className="font-display text-lg font-bold text-ink">{t('Take back the Game Master seat')}</h2>
              <p className="text-sm text-muted">
                {t('Enter the recovery code from your old phone. That phone stops being the Game Master.')}
              </p>
              <label htmlFor="home-recovery-code" className="block text-sm font-medium text-ink">
                {t('Recovery code')}
              </label>
              <input
                id="home-recovery-code"
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={12}
                placeholder={t('8 letters or digits')}
                className={`${inputCls} tabular-nums tracking-widest placeholder:tracking-normal `}
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={!recoveryCode.trim()}
                  className="flex-1 h-12 rounded-2xl bg-accent text-white font-semibold text-sm hover:brightness-110 disabled:bg-line disabled:text-muted disabled:cursor-not-allowed transition"
                >
                  {t('Take over')}
                </button>
                <button
                  type="button"
                  onClick={() => setRecovering(false)}
                  className="h-12 px-4 rounded-2xl bg-raised border border-transparent hover:bg-line text-sm text-ink transition"
                >
                  {t('Back')}
                </button>
              </div>
            </form>
          )}

          {/* An invite link only joins: hosting a game lives on the plain home page. */}
          {!recovering && (
            <div className="pt-3 border-t border-line flex justify-center">
              <button
                type="button"
                onClick={() => setRecovering(true)}
                className="h-10 px-3 text-sm text-muted hover:text-ink flex items-center gap-1.5"
              >
                <KeyRound aria-hidden="true" className="w-4 h-4" />
                {t("I'm the Game Master of this room")}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-surface border border-transparent rounded-3xl p-5 space-y-4">
          {nameField}

          <div role="radiogroup" aria-label={t('Game mode')} className="space-y-2">
            <button
              type="button"
              role="radio"
              aria-checked={mode === 'GM'}
              onClick={() => setMode('GM')}
              className={`min-h-11 w-full px-3.5 py-2.5 rounded-2xl border text-left text-sm font-semibold transition ${
                mode === 'GM'
                  ? 'bg-accent/15 border-accent text-ink'
                  : 'bg-ground border-line text-muted hover:text-ink hover:border-accent/40'
              }`}
            >
              {t('With a Game Master')}
            </button>
            <div>
              <button
                type="button"
                role="radio"
                aria-checked={mode === 'NO_GM'}
                aria-describedby="no-gm-mode-help"
                onClick={() => setMode('NO_GM')}
                className={`min-h-11 w-full px-3.5 py-2.5 rounded-2xl border text-left text-sm font-semibold transition ${
                  mode === 'NO_GM'
                    ? 'bg-accent/15 border-accent text-ink'
                    : 'bg-ground border-line text-muted hover:text-ink hover:border-accent/40'
                }`}
              >
                {t('Everyone plays')}
              </button>
              <p id="no-gm-mode-help" className="text-xs text-muted px-1 mt-1">
                {t('One phone runs the night; the host plays too.')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={host}
            className="w-full h-12 rounded-2xl bg-accent text-white font-semibold text-base hover:brightness-110 transition flex items-center justify-center gap-2"
          >
            <Moon className="w-4 h-4" />
            {t('Host a new game')}
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-line" />
            <span id="join-label" className="px-3 text-sm text-muted">
              {t('or join with a room code')}
            </span>
            <div className="flex-grow border-t border-line" />
          </div>

          <form onSubmit={join} className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                aria-labelledby="join-label"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={10}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="MH-4829"
                className={`${inputCls} flex-1 tabular-nums uppercase`}
              />
              <button
                type="submit"
                disabled={!cleanName || !cleanCode}
                className="h-12 px-5 rounded-2xl bg-ground border border-accent/50 hover:bg-accent/15 disabled:border-line disabled:text-muted disabled:cursor-not-allowed text-accent-ink text-sm font-semibold flex items-center gap-1.5 transition"
              >
                <Users className="w-4 h-4" />
                {t('Join')}
              </button>
            </div>
            {cleanCode && !cleanName && <p className="text-sm text-accent-ink">{t('Enter your name above to join.')}</p>}
          </form>
        </div>
      )}
      {!invited && <PastGames />}
    </div>
  );
}

/** The last few games played on this device, newest first. Stored locally only. */
function PastGames() {
  const { t, role, lang } = useT();
  const [games, setGames] = useState<PastGame[]>(readHistory);
  if (games.length === 0) return null;
  const line = (g: PastGame) =>
    g.myRole === undefined
      ? t('You ran this game')
      : g.won
        ? t('You won as the {role}', { role: ROLES[g.myRole] ? role(g.myRole) : t('villager') })
        : t('You lost as the {role}', { role: ROLES[g.myRole] ? role(g.myRole) : t('villager') });
  return (
    <section aria-labelledby="past-heading" className="space-y-2 pt-2">
      <div className="flex items-center justify-between">
        <h2 id="past-heading" className="font-display text-lg font-bold text-ink">
          {t('Your past games')}
        </h2>
        <button
          type="button"
          onClick={() => {
            clearHistory();
            setGames([]);
          }}
          className="h-9 px-2 text-sm text-muted hover:text-ink"
        >
          {t('Clear')}
        </button>
      </div>
      <ul className="bg-surface rounded-3xl px-4 divide-y divide-line/60">
        {games.slice(0, 5).map((g) => (
          <li key={g.id} className="py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-ink truncate">{g.title}</p>
              <p className="text-xs text-muted">
                {line(g)} · {t('{count} players', { count: g.players })}
              </p>
            </div>
            <time dateTime={new Date(g.endedAt).toISOString()} className="text-xs text-muted shrink-0 tabular-nums">
              {new Date(g.endedAt).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-GB', {
                day: 'numeric',
                month: 'short',
              })}
            </time>
          </li>
        ))}
      </ul>
    </section>
  );
}
