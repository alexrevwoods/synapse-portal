import { useEffect, useRef, useState } from "react";

export function useBuilderDraft<T>(key: string, initial: T) {
  const baseline = JSON.stringify(initial);
  const [state, setState] = useState<{
    value: T;
    dirty: boolean;
    restored: boolean;
  }>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (
        saved?.version === 1 &&
        saved.value &&
        typeof saved.value === "object"
      ) {
        return {
          value: { ...initial, ...saved.value },
          dirty: true,
          restored: true,
        };
      }
    } catch {
      /* Storage may be disabled; editing still works. */
    }
    return { value: initial, dirty: false, restored: false };
  });
  const current = useRef(state);
  current.current = state;
  const [storageError, setStorageError] = useState(false);
  const persist = (value: T) => {
    try {
      localStorage.setItem(key, JSON.stringify({ version: 1, value }));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  };
  const setValue = (value: T | ((previous: T) => T)) => {
    const next =
      typeof value === "function"
        ? (value as (previous: T) => T)(current.current.value)
        : value;
    const updated = {
      value: next,
      dirty: true,
      restored: current.current.restored,
    };
    current.current = updated;
    setState(updated);
    persist(next);
  };
  const discard = () => {
    try {
      localStorage.removeItem(key);
    } catch {
      /* noop */
    }
    const next = { value: initial, dirty: false, restored: false };
    current.current = next;
    setState(next);
  };
  const markSaved = (sent: T) => {
    if (JSON.stringify(current.current.value) !== JSON.stringify(sent)) return;
    try {
      localStorage.removeItem(key);
    } catch {
      /* noop */
    }
    const next = { value: sent, dirty: false, restored: false };
    current.current = next;
    setState(next);
  };
  useEffect(() => {
    if (!current.current.dirty)
      setState({ value: initial, dirty: false, restored: false });
  }, [baseline]); // Server refreshes must never overwrite an unfinished draft.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (current.current.dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  return {
    value: state.value,
    setValue,
    dirty: state.dirty,
    restored: state.restored,
    storageError,
    markSaved,
    discard,
  };
}
