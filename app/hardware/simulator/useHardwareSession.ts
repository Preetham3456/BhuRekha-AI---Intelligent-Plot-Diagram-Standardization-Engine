"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "bhurekha-hardware-session-v1";

export function useHardwareSession() {
  const [sessionId, setSessionId] = useState<string | null>(null);

  useEffect(() => {
    let id = window.localStorage.getItem(STORAGE_KEY);
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
      id = window.crypto.randomUUID();
      window.localStorage.setItem(STORAGE_KEY, id);
    }
    const frame = window.requestAnimationFrame(() => setSessionId(id));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return sessionId;
}
