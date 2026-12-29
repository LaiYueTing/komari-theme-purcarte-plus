import { useEffect } from "react";
import { useAppConfig } from "@/config";
import "sakura-js/dist/sakura.min.css";
import "./sakura.css";
import sakuraScriptUrl from "sakura-js/dist/sakura.min.js?url&no-inline";

declare global {
  interface Window {
    Sakura?: new (
      selector: string,
      options?: unknown
    ) => { stop?: (graceful?: boolean) => void };
  }
}

const CONTAINER_ID = "sakura-container";
const SCRIPT_ID = "sakura-script";
const MOBILE_QUERY = "(max-width: 720px)";
const TABLET_QUERY = "(max-width: 1024px)";

const TABLET_CONFIG = { delay: 400, maxSize: 12, minSize: 6 };
const DESKTOP_CONFIG = { delay: 200, maxSize: 14, minSize: 8 };

const loadScript = (onReady: () => void) => {
  if (window.Sakura) {
    onReady();
    return () => {};
  }
  let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = sakuraScriptUrl;
    document.body.appendChild(script);
  }
  const element = script;
  element.addEventListener("load", onReady, { once: true });
  return () => element.removeEventListener("load", onReady);
};

/**
 * 櫻花飄落特效；手機不顯示。
 * 頁面本身會捲動，因此掛在固定於畫面的容器，而不是 body。
 */
export function Sakura() {
  const { enableSakura } = useAppConfig();

  useEffect(() => {
    if (!enableSakura) return;

    const mobile = window.matchMedia(MOBILE_QUERY);
    const tablet = window.matchMedia(TABLET_QUERY);
    let stop: (() => void) | null = null;

    const start = () => {
      stop?.();
      stop = null;
      if (mobile.matches) return;

      const container = document.createElement("div");
      container.id = CONTAINER_ID;
      document.body.appendChild(container);
      let instance: { stop?: (graceful?: boolean) => void } | null = null;
      const cancel = loadScript(() => {
        if (!window.Sakura) return;
        instance = new window.Sakura(
          `#${CONTAINER_ID}`,
          tablet.matches ? TABLET_CONFIG : DESKTOP_CONFIG
        );
      });
      stop = () => {
        cancel();
        instance?.stop?.();
        container.remove();
      };
    };

    start();
    mobile.addEventListener("change", start);
    tablet.addEventListener("change", start);
    return () => {
      mobile.removeEventListener("change", start);
      tablet.removeEventListener("change", start);
      stop?.();
    };
  }, [enableSakura]);

  return null;
}
