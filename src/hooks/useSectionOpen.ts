import { useCallback, useState } from "react";

/** 記在瀏覽器裡的開關；key 存的是「已隱藏」，未設定時使用 defaultOpen */
export const useSectionOpen = (hiddenKey: string, defaultOpen = true) => {
  const [open, setOpen] = useState(() => {
    const hidden = localStorage.getItem(hiddenKey);
    return hidden === null ? defaultOpen : hidden !== "true";
  });
  const toggle = useCallback(() => {
    setOpen((current) => {
      localStorage.setItem(hiddenKey, String(current));
      return !current;
    });
  }, [hiddenKey]);
  return [open, toggle] as const;
};
