import { useEffect, useState } from "react";

export const POLL_INTERVAL_MS = 3000;

interface Result<T> {
  data: T | null;
  error: string | null;
}

export function usePolledResource<T>(load: (() => Promise<T>) | null): Result<T> {
  const [result, setResult] = useState<(Result<T> & { load: typeof load }) | null>(null);

  useEffect(() => {
    if (!load) return;
    let disposed = false;
    let inFlight = false;
    let hasData = false;

    const refresh = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const data = await load();
        if (!disposed) {
          hasData = true;
          setResult({ load, data, error: null });
        }
      } catch (error) {
        // Keep the last good result through background polling failures.
        if (!disposed && !hasData) setResult({ load, data: null, error: String(error) });
      } finally {
        inFlight = false;
      }
    };

    const whileVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    void refresh();
    const timer = setInterval(whileVisible, POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", whileVisible);
    return () => {
      disposed = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", whileVisible);
    };
  }, [load]);

  return result && result.load === load ? result : { data: null, error: null };
}
