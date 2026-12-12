import { useEffect } from 'react';

/**
 * Keeps the screen on while `active`. The browser drops the lock whenever the tab is hidden,
 * so it is asked for again each time the page comes back. Silently does nothing where unsupported.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;

    const acquire = async () => {
      if (document.hidden || lock) return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (cancelled) {
          void next.release();
          return;
        }
        lock = next;
        next.addEventListener('release', () => {
          if (lock === next) lock = null;
        });
      } catch {
        // Low battery mode or no user gesture yet: the screen simply follows its normal timeout.
      }
    };
    const onVis = () => {
      if (!document.hidden) void acquire();
    };

    void acquire();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      void lock?.release();
      lock = null;
    };
  }, [active]);
}
