import { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useT } from '../lib/i18n';

interface GmRecoveryCodeProps {
  code: string;
  /** Inline under the GM status strip, instead of a standalone lobby panel. */
  compact?: boolean;
}

/** Players sit within reading distance of the GM's phone: the code shows briefly, then hides. */
const SHOW_MS = 10_000;

/** GM-only: the one-time code that moves the host seat to a new device if this one dies. */
export function GmRecoveryCode({ code, compact = false }: GmRecoveryCodeProps) {
  const { t } = useT();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!shown) return;
    const id = window.setTimeout(() => setShown(false), SHOW_MS);
    return () => window.clearTimeout(id);
  }, [shown]);

  const toggle = shown ? (
    <button
      type="button"
      onClick={() => setShown(false)}
      aria-label={t('Recovery code {code}. Tap to hide.', { code: code.split('').join(' ') })}
      className="h-10 px-3.5 rounded-xl bg-accent/10 border border-transparent tabular-nums text-base font-semibold tracking-[0.2em] text-accent-ink tabular-nums"
    >
      {code}
    </button>
  ) : (
    <button
      type="button"
      onClick={() => setShown(true)}
      className="h-10 px-3.5 rounded-xl bg-raised border border-transparent hover:bg-line text-sm font-medium text-ink transition"
    >
      {t('Show recovery code')}
    </button>
  );

  if (compact) {
    return (
      <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {t('If this phone dies, open the room link on another phone and enter this code.')}
        </p>
        {toggle}
      </div>
    );
  }

  return (
    <section
      aria-labelledby="gm-recovery-heading"
      className="mt-6 mb-10 sm:mb-0 bg-surface border border-transparent rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3"
    >
      <div className="min-w-0 space-y-0.5">
        <h2 id="gm-recovery-heading" className="text-sm font-medium text-ink flex items-center gap-2">
          <KeyRound aria-hidden="true" className="w-4 h-4 text-accent-ink shrink-0" />
          {t('If this phone dies')}
        </h2>
        <p className="text-sm text-muted">
          {t(
            'Open the room link on another phone and choose "I\'m the Game Master". Note the code somewhere private; during the game it stays under Recovery.'
          )}
        </p>
      </div>
      {toggle}
    </section>
  );
}
