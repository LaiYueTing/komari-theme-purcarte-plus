import { useCallback, useState } from "react";

/** 和 useState 相同，但會把值記在瀏覽器，下次開啟時還原 */
export const useStoredState = <T>(key: string, initial: T) => {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? initial : JSON.parse(raw);
    } catch {
      return initial;
    }
  });

  const store = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // 無法寫入時，只在這次瀏覽有效
      }
    },
    [key]
  );

  return [value, store] as const;
};
