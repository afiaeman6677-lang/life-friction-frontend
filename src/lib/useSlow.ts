"use client";

import { useEffect, useState } from "react";

/**
 * True once `active` has stayed true for `ms`: lets a busy button explain a long wait
 * (the hosted API sleeps when idle and can take up to a minute to wake up).
 */
export function useSlow(active: boolean, ms = 6000): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setSlow(true), ms);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [active, ms]);
  return active && slow;
}
