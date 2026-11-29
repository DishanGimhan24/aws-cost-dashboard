"use client";

import { useCallback, useSyncExternalStore } from "react";

const STORAGE_KEY = "aws-dashboard:read-notifications";
const EMPTY: string[] = [];

let cachedRaw: string | null = null;
let cached: string[] = EMPTY;
const listeners = new Set<() => void>();

function readIds(): string[] {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return cached; // storage blocked: fall back to in-memory state
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cached = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : EMPTY;
  } catch {
    cached = EMPTY;
  }
  return cached;
}

function writeIds(ids: string[]): void {
  cachedRaw = JSON.stringify(ids);
  cached = ids;
  try {
    window.localStorage.setItem(STORAGE_KEY, cachedRaw);
  } catch {
    /* storage unavailable; keep in memory for this session */
  }
  listeners.forEach((l) => l());
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** Read notification IDs persisted in localStorage (kept in sync across tabs). */
export function useReadNotifications() {
  const readIdList = useSyncExternalStore(subscribe, readIds, () => EMPTY);

  const markRead = useCallback((id: string) => {
    const current = readIds();
    if (!current.includes(id)) writeIds([...current, id]);
  }, []);

  const markAllRead = useCallback((ids: string[]) => {
    const merged = new Set([...readIds(), ...ids]);
    writeIds(Array.from(merged));
  }, []);

  return { readIdList, markRead, markAllRead };
}
