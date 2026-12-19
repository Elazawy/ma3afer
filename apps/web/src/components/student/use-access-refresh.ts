import { useEffect, useEffectEvent } from 'react';

// Only the API can tell whether another Entitlement now covers this Lecture.
// Recheck on the deadline even if a suspended tab missed its timer.
export function useAccessRefresh(
  expiresAt: string | undefined,
  refresh: () => void,
) {
  const recheck = useEffectEvent(refresh);
  useEffect(() => {
    if (!expiresAt) return;
    const deadline = Date.parse(expiresAt);
    // An ahead-of-server client clock must not create a request loop.
    if (deadline <= Date.now()) return;
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        recheck();
      } else {
        // Long Academic Year deadlines exceed browser timer limits.
        timer = window.setTimeout(schedule, Math.min(remaining, 2_147_483_647));
      }
    }
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [expiresAt]);
}
