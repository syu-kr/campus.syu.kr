"use client";

import { useEffect, useState } from "react";

export function useRoommateClock(wakeAt?: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const update = () => setNow(Date.now());
    const interval = window.setInterval(update, 60000);
    window.addEventListener("focus", update);
    return () => { window.clearInterval(interval); window.removeEventListener("focus", update); };
  }, []);
  useEffect(() => {
    if (wakeAt === undefined) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, wakeAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [wakeAt]);
  return now;
}
