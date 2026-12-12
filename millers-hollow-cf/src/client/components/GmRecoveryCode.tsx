import { useState } from 'react';
import { KeyRound } from 'lucide-react';

interface GmRecoveryCodeProps {
  code: string;
}

/** GM-only: the one-time code that moves the host seat to a new device if this one dies. */
export function GmRecoveryCode({ code }: GmRecoveryCodeProps) {
  const [shown, setShown] = useState(false);

  return (
    <section
      aria-labelledby="gm-recovery-heading"
      className="mt-6 mb-10 sm:mb-0 bg-slateink border border-hairline rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
    >
      <div className="min-w-0 space-y-0.5">
        <h2 id="gm-recovery-heading" className="text-sm font-medium text-parchment flex items-center gap-2">
          <KeyRound aria-hidden="true" className="w-4 h-4 text-amberlamp shrink-0" />
          If this phone dies
        </h2>
        <p className="text-xs text-ash">
          Open the room on another device and choose "I'm the Game Master". Keep this code away from players.
        </p>
      </div>
      {shown ? (
        <button
          type="button"
          onClick={() => setShown(false)}
          aria-label={`Recovery code ${code.split('').join(' ')}. Tap to hide.`}
          className="h-10 px-3.5 rounded-lg bg-obsidian border border-amberlamp/50 font-mono text-base font-semibold tracking-[0.2em] text-amberlamp tabular-nums"
        >
          {code}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShown(true)}
          className="h-10 px-3.5 rounded-lg bg-obsidian border border-hairline hover:border-amberlamp/50 text-xs font-medium text-parchment transition"
        >
          Show recovery code
        </button>
      )}
    </section>
  );
}
