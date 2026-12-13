import { useState } from 'react';
import { Hourglass, KeyRound } from 'lucide-react';
import { useT } from '../lib/i18n';

interface JoinRefusalProps {
  roomCode: string;
  code: string;
  message: string;
  /** Feedback from a failed recovery-code attempt. */
  detail?: string;
  onRecover: (recoveryCode: string) => void;
  onLeave: () => void;
}

/** What a device sees when the room won't seat it straight away. */
export function JoinRefusal({ roomCode, code, message, detail, onRecover, onLeave }: JoinRefusalProps) {
  const { t } = useT();
  const [recoveryOpen, setRecoveryOpen] = useState(Boolean(detail));
  const [recoveryCode, setRecoveryCode] = useState('');

  if (code === 'SEAT_REQUESTED') {
    return (
      <div className="max-w-sm mx-auto mt-16 bg-slateink border border-amberlamp/40 rounded-2xl p-6 text-center space-y-4">
        {recoveryOpen ? (
          <>
            <KeyRound aria-hidden="true" className="w-6 h-6 text-amberlamp mx-auto" />
            <h1 className="font-serif text-xl font-semibold text-parchment">{t('Take back the Game Master seat')}</h1>
            <p className="text-sm text-ash">
              {t('Your old phone stops being the Game Master as soon as this one takes over.')}
            </p>
          </>
        ) : (
          <>
            <Hourglass aria-hidden="true" className="w-6 h-6 text-amberlamp mx-auto" />
            <h1 className="font-serif text-xl font-semibold text-parchment">{t('Waiting for your seat')}</h1>
            <p role="status" className="text-sm text-ash">
              {t(
                "The game in {roomCode} has already started. Tell the Game Master you're here: they'll give you back your seat, and your card appears on this screen.",
                { roomCode }
              )}
            </p>
            <p className="text-sm text-ash">
              {t('Not in this game? Stay on this screen: you get a seat when the next round starts.')}
            </p>
            <button
              type="button"
              onClick={onLeave}
              className="w-full h-11 rounded-xl bg-obsidian border border-hairline hover:border-amberlamp/50 text-sm font-medium text-parchment transition"
            >
              {t('Cancel')}
            </button>
          </>
        )}

        <div className="pt-3 border-t border-hairline text-left">
          {!recoveryOpen ? (
            <button
              type="button"
              onClick={() => setRecoveryOpen(true)}
              aria-expanded={false}
              className="h-10 w-full text-sm font-medium text-amberlamp hover:text-parchment flex items-center justify-center gap-1.5"
            >
              <KeyRound aria-hidden="true" className="w-3.5 h-3.5" />
              {t("I'm the Game Master on a new device")}
            </button>
          ) : (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (recoveryCode.trim()) onRecover(recoveryCode);
              }}
            >
              <label htmlFor="recovery-code" className="block text-sm font-medium text-parchment">
                {t('Recovery code from your old device')}
              </label>
              <div className="flex gap-2">
                <input
                  id="recovery-code"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={12}
                  aria-describedby={detail ? 'recovery-error' : undefined}
                  aria-invalid={Boolean(detail)}
                  placeholder={t('8 letters or digits')}
                  className="flex-1 min-w-0 h-11 px-3 rounded-lg bg-obsidian border border-hairline focus:border-amberlamp text-sm font-mono tracking-widest text-parchment placeholder:text-ash placeholder:tracking-normal placeholder:font-sans outline-none"
                />
                <button
                  type="submit"
                  disabled={!recoveryCode.trim()}
                  className="h-11 px-4 rounded-lg bg-amberlamp text-obsidian text-sm font-semibold hover:brightness-110 disabled:bg-hairline disabled:text-ash disabled:cursor-not-allowed transition"
                >
                  {t('Take over')}
                </button>
              </div>
              {detail && (
                <p id="recovery-error" role="alert" className="text-sm text-crimson-ink">
                  {detail}
                </p>
              )}
              <button
                type="button"
                onClick={() => setRecoveryOpen(false)}
                className="h-10 text-sm text-ash hover:text-parchment"
              >
                {t('Back to waiting')}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const title =
    code === 'KICKED'
      ? t('Removed from {roomCode}', { roomCode })
      : code === 'SEAT_DENIED'
        ? t('Seat request turned down')
        : code === 'HOST_MOVED'
          ? t('You are no longer the Game Master here')
          : code === 'NO_ROOM'
            ? t('No game called {roomCode}', { roomCode })
            : code === 'RECOVERY_FAILED'
              ? t("That recovery code didn't work")
              : code === 'ROOM_TAKEN'
                ? t('That room code is taken')
                : t("Can't join {roomCode}", { roomCode });

  return (
    <div
      role="alert"
      className="max-w-sm mx-auto mt-16 bg-slateink border border-crimson/50 rounded-2xl p-6 text-center space-y-4"
    >
      <h1 className="font-serif text-xl font-semibold text-parchment">{title}</h1>
      <p className="text-sm text-ash">{message}</p>
      <button
        type="button"
        onClick={onLeave}
        className="w-full h-11 rounded-xl bg-amberlamp text-obsidian font-semibold text-sm hover:brightness-110 transition"
      >
        {t('Back to start')}
      </button>
    </div>
  );
}
