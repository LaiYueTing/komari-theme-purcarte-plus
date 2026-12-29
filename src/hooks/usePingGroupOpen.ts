import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** 線路分組的開合狀態；所有卡片共用，並記在瀏覽器裡 */
export const usePingGroupOpen = (title: string, defaultOpen: boolean) => {
  const key = `pingGroupOpen:${title}`;
  const saved = useSyncExternalStore(subscribe, () => localStorage.getItem(key));
  const open = saved === null ? defaultOpen : saved === "true";
  const toggle = useCallback(() => {
    localStorage.setItem(key, String(!open));
    listeners.forEach((listener) => listener());
  }, [key, open]);
  return [open, toggle] as const;
};
