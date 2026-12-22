"use client";

import { useEffect, useState } from "react";

/**
 * Turns a "remaining ms at send time" value from the server into a local countdown.
 * `key` changes whenever a new timed phase starts.
 */
export function useCountdown(remainingMs: number, key: string): number {
  const [remaining, setRemaining] = useState(remainingMs);

  useEffect(() => {
    const deadline = Date.now() + remainingMs;
    const tick = () => setRemaining(Math.max(0, deadline - Date.now()));
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
    // Only restart when a new phase starts, not on every state broadcast.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return remaining;
}
