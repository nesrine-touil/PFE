import { useEffect, useRef, useCallback, useState } from "react";

const AUTO_REFRESH_MS = 5 * 60 * 1000; // 5 minutes

/**
 * useAutoRefresh
 * Calls `onRefresh` every `intervalMs` (default 5 min).
 * Pauses when the browser tab is hidden.
 * Returns { lastRefreshed, countdownSecs, triggerRefresh }
 */
export function useAutoRefresh(onRefresh, intervalMs = AUTO_REFRESH_MS) {
  const [lastRefreshed, setLastRefreshed] = useState(null);
  const [countdownSecs, setCountdownSecs] = useState(Math.round(intervalMs / 1000));

  const onRefreshRef = useRef(onRefresh);
  useEffect(() => { onRefreshRef.current = onRefresh; }, [onRefresh]);

  const nextFireRef = useRef(Date.now() + intervalMs);

  const doRefresh = useCallback(() => {
    onRefreshRef.current?.();
    const now = Date.now();
    setLastRefreshed(new Date());
    nextFireRef.current = now + intervalMs;
    setCountdownSecs(Math.round(intervalMs / 1000));
  }, [intervalMs]);

  // Main auto-refresh interval
  useEffect(() => {
    // Don't fire if tab is hidden
    const handleVisibility = () => {
      if (document.hidden) return;
      // If we came back and the timer already fired, refresh immediately
      if (Date.now() >= nextFireRef.current) {
        doRefresh();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [doRefresh]);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.hidden) return;
      if (Date.now() >= nextFireRef.current) {
        doRefresh();
      }
    }, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs, doRefresh]);

  // Countdown ticker (updates every second)
  useEffect(() => {
    const id = setInterval(() => {
      const remaining = Math.max(0, Math.round((nextFireRef.current - Date.now()) / 1000));
      setCountdownSecs(remaining);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const triggerRefresh = useCallback(() => {
    doRefresh();
  }, [doRefresh]);

  return { lastRefreshed, countdownSecs, triggerRefresh };
}
