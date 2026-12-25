import { useEffect } from "react";
import { useAppConfig } from "@/config";
import { useIsMobile } from "@/hooks/useMobile";

declare global {
  interface Window {
    Sakura?: new (selector: string, options?: unknown) => { stop?: (graceful?: boolean) => void };
  }
}

const SAKURA_CSS = "https://cdn.jsdelivr.net/npm/sakura-js@1.1.1/dist/sakura.min.css";
const SAKURA_JS = "https://cdn.jsdelivr.net/npm/sakura-js@1.1.1/dist/sakura.min.js";
const CONTAINER_ID = "sakura-container";

/**
 * 櫻花飄落特效
 *
 * 動態載入 sakura-js 並在專用容器上初始化，僅在桌面端、且於主題設定中啟用時生效。
 *
 * 不直接掛在 body：花瓣的 fall 動畫結束後 top 會還原為 auto，在 body 內剛好停在
 * 頁面底部的可視範圍內，sakura-js 會誤判仍在畫面中而不移除，導致花瓣不斷堆積。
 */
export function Sakura() {
  const { enableSakura } = useAppConfig();
  const isMobile = useIsMobile();

  useEffect(() => {
    if (!enableSakura || isMobile) return;

    let cancelled = false;
    let instance: { stop?: (graceful?: boolean) => void } | null = null;

    // 底部多延伸 40px（大於花瓣最大的負 margin-top），避免花瓣還在畫面內就走完落下動畫
    const container = document.createElement("div");
    container.id = CONTAINER_ID;
    container.style.cssText =
      "position:fixed;top:0;left:0;right:0;bottom:-40px;overflow:hidden;pointer-events:none;";
    // 落下動畫結束即移除花瓣
    container.addEventListener("animationend", (e) => {
      if (e.animationName === "fall") (e.target as HTMLElement).remove();
    });
    document.body.appendChild(container);

    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = SAKURA_CSS;
    document.head.appendChild(link);

    const init = () => {
      if (cancelled || !window.Sakura) return;
      try {
        instance = new window.Sakura(`#${CONTAINER_ID}`);
      } catch {
        /* 初始化失敗則忽略 */
      }
    };

    let script = document.querySelector<HTMLScriptElement>(
      `script[src="${SAKURA_JS}"]`
    );
    if (window.Sakura) {
      init();
    } else if (script) {
      script.addEventListener("load", init);
    } else {
      script = document.createElement("script");
      script.src = SAKURA_JS;
      script.async = true;
      script.addEventListener("load", init);
      document.body.appendChild(script);
    }

    return () => {
      cancelled = true;
      try {
        instance?.stop?.(true);
      } catch {
        /* ignore */
      }
      script?.removeEventListener("load", init);
      link.remove();
      // 花瓣都在容器內，一併移除
      container.remove();
    };
  }, [enableSakura, isMobile]);

  return null;
}
