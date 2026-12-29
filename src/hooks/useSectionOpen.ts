import { useCallback, useState } from "react";

/** 記在瀏覽器裡的開關；key 存的是「已隱藏」，未設定時視為顯示 */
export const useSectionOpen = (hiddenKey: string) => {
  const [open, setOpen] = useState(
    () => localStorage.getItem(hiddenKey) !== "true"
  );
  const toggle = useCallback(() => {
    setOpen((current) => {
      localStorage.setItem(hiddenKey, String(current));
      return !current;
    });
  }, [hiddenKey]);
  return [open, toggle] as const;
};
