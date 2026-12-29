import { useSyncExternalStore } from "react";

const mobileQuery = window.matchMedia("(max-width: 767px)");

const subscribe = (listener: () => void) => {
  mobileQuery.addEventListener("change", listener);
  return () => mobileQuery.removeEventListener("change", listener);
};

/** 第一次渲染就取得正確結果，避免手機先載入電腦版的背景與版面 */
export const useIsMobile = () =>
  useSyncExternalStore(subscribe, () => mobileQuery.matches);
