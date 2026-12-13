import { useState } from 'react';
import { KeyRound, Moon, Users } from 'lucide-react';
import { CARD_BACK_IMG, ROLES } from '../../shared/roles';
import { clearHistory, readHistory, type PastGame } from '../lib/history';
import { useT } from '../lib/i18n';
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
  'w-full h-12 bg-obsidian border border-hairline focus:border-amberlamp rounded-xl px-3.5 text-base text-parchment placeholder:text-ash outline-none';

export function HomeView({ initialRoomCode = '', onEnterRoom }: HomeViewProps) {
  const { t } = useT();
  const [name, setName] = useState(readLastName);
  const [code, setCode] = useState(initialRoomCode.toUpperCase());
  // Arriving from an invite link or QR means "join this room": hosting becomes the side door.
  const invited = Boolean(initialRoomCode);
  const [recovering, setRecovering] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');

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
    onEnterRoom(generateRoomCode(), cleanName || t('Game Master'), { intent: 'create' });
  };

  const recover = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cleanCode || !recoveryCode.trim()) return;
    onEnterRoom(cleanCode, cleanName || t('Game Master'), { intent: 'join', recoveryCode: recoveryCode.trim() });
  };

  const nameField = (
    <div className="space-y-1.5">
      <label htmlFor="display-name" className="block text-sm font-medium text-parchment">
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
        <div className="w-20 mx-auto rounded-xl overflow-hidden border border-amberlamp/40 shadow-2xl">
          <img src={CARD_BACK_IMG} alt="" className="w-full aspect-[3/4] object-cover" />
        </div>
        {invited ? (
          <>
            <h1 className="font-serif text-3xl font-bold text-parchment">
              {t('Join')} <span className="font-mono text-amberlamp">{cleanCode}</span>
            </h1>
            <p className="text-sm text-ash">{t("You've been invited to a game of Miller's Hollow.")}</p>
          </>
        ) : (
          <>
            <h1 className="font-serif text-3xl font-bold text-parchment">Miller's Hollow</h1>
            <p className="text-sm text-ash">{t('One phone runs the night. Everyone else holds a secret card.')}</p>
          </>
        )}
      </div>

      {invited ? (
        <div className="bg-slateink border border-hairline rounded-2xl p-5 space-y-4">
          {!recovering ? (
            <form onSubmit={join} className="space-y-4">
              {nameField}
              <button
                type="submit"
                disabled={!cleanName}
                className="w-full h-12 rounded-xl bg-amberlamp text-obsidian font-semibold text-base hover:brightness-110 disabled:bg-hairline disabled:text-ash disabled:cursor-not-allowed transition flex items-center justify-center gap-2"
              >
                <Users className="w-4 h-4" />
                {t('Join the game')}
              </button>
            </form>
          ) : (
            <form onSubmit={recover} className="space-y-3">
              <h2 className="font-serif text-lg font-semibold text-parchment">{t('Take back the Game Master seat')}</h2>
              <p className="text-sm text-ash">
                {t('Enter the recovery code from your old phone. That phone stops being the Game Master.')}
              </p>
              <label htmlFor="home-recovery-code" className="block text-sm font-medium text-parchment">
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
                className={`${inputCls} font-mono tracking-widest placeholder:tracking-normal placeholder:font-sans`}
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={!recoveryCode.trim()}
                  className="flex-1 h-12 rounded-xl bg-amberlamp text-obsidian font-semibold text-sm hover:brightness-110 disabled:bg-hairline disabled:text-ash disabled:cursor-not-allowed transition"
                >
                  {t('Take over')}
                </button>
                <button
                  type="button"
                  onClick={() => setRecovering(false)}
                  className="h-12 px-4 rounded-xl bg-obsidian border border-hairline hover:border-amberlamp/50 text-sm text-parchment transition"
                >
                  {t('Back')}
                </button>
              </div>
            </form>
          )}

          {/* An invite link only joins: hosting a game lives on the plain home page. */}
          {!recovering && (
            <div className="pt-3 border-t border-hairline flex justify-center">
              <button
                type="button"
                onClick={() => setRecovering(true)}
                className="h-10 px-3 text-sm text-ash hover:text-parchment flex items-center gap-1.5"
              >
                <KeyRound aria-hidden="true" className="w-4 h-4" />
                {t("I'm the Game Master of this room")}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-slateink border border-hairline rounded-2xl p-5 space-y-4">
          {nameField}

          <button
            type="button"
            onClick={host}
            className="w-full h-12 rounded-xl bg-amberlamp text-obsidian font-semibold text-base hover:brightness-110 transition flex items-center justify-center gap-2"
          >
            <Moon className="w-4 h-4" />
            {t('Host a new game')}
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-hairline" />
            <span id="join-label" className="px-3 text-sm text-ash">
              {t('or join with a room code')}
            </span>
            <div className="flex-grow border-t border-hairline" />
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
                className={`${inputCls} flex-1 font-mono uppercase`}
              />
              <button
                type="submit"
                disabled={!cleanName || !cleanCode}
                className="h-12 px-5 rounded-xl bg-obsidian border border-amberlamp/50 hover:bg-amberlamp/15 disabled:border-hairline disabled:text-ash disabled:cursor-not-allowed text-amberlamp text-sm font-semibold flex items-center gap-1.5 transition"
              >
                <Users className="w-4 h-4" />
                {t('Join')}
              </button>
            </div>
            {cleanCode && !cleanName && <p className="text-sm text-amberlamp">{t('Enter your name above to join.')}</p>}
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
        <h2 id="past-heading" className="text-sm font-semibold text-ash">
          {t('Your past games')}
        </h2>
        <button
          type="button"
          onClick={() => {
            clearHistory();
            setGames([]);
          }}
          className="h-9 px-2 text-sm text-ash hover:text-parchment"
        >
          {t('Clear')}
        </button>
      </div>
      <ul className="divide-y divide-hairline border-y border-hairline">
        {games.slice(0, 5).map((g) => (
          <li key={g.id} className="py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-parchment truncate">{g.title}</p>
              <p className="text-xs text-ash">
                {line(g)} · {t('{count} players', { count: g.players })}
              </p>
            </div>
            <time dateTime={new Date(g.endedAt).toISOString()} className="text-xs text-ash shrink-0 tabular-nums">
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
