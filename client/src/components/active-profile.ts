import { useEffect, useSyncExternalStore } from "react";

export const ACTIVE_PROFILE_KEY = "whoarewe-active-profile-id";
const CHANGE_EVENT = "whoarewe-active-profile-change";
let memoryId: number | null = null;

export function readActiveProfileId(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const value = Number(window.localStorage.getItem(ACTIVE_PROFILE_KEY));
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  } catch {
    return memoryId;
  }
}

export function setActiveProfileId(id: number) {
  if (!Number.isSafeInteger(id) || id <= 0 || typeof window === "undefined")
    return;
  memoryId = id;
  try {
    window.localStorage.setItem(ACTIVE_PROFILE_KEY, String(id));
  } catch {
    /* Private browsing may disallow storage. */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function resolveActiveProfile<T extends { id: number }>(
  profiles: T[] | undefined,
  savedId: number | null
): T | undefined {
  return profiles?.find(profile => profile.id === savedId) ?? profiles?.[0];
}

function subscribe(listener: () => void) {
  const storageListener = (event: StorageEvent) => {
    if (!event.key || event.key === ACTIVE_PROFILE_KEY) listener();
  };
  window.addEventListener("storage", storageListener);
  window.addEventListener(CHANGE_EVENT, listener);
  return () => {
    window.removeEventListener("storage", storageListener);
    window.removeEventListener(CHANGE_EVENT, listener);
  };
}

export function useActiveProfile<T extends { id: number }>(
  profiles: T[] | undefined
) {
  const savedId = useSyncExternalStore(
    subscribe,
    readActiveProfileId,
    () => null
  );
  const active = resolveActiveProfile(profiles, savedId);
  useEffect(() => {
    if (active && active.id !== savedId) setActiveProfileId(active.id);
  }, [active?.id, savedId]);
  return [active, setActiveProfileId] as const;
}
