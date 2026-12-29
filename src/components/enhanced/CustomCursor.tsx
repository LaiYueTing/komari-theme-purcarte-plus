import { useEffect } from "react";
import { DEFAULT_CONFIG, useAppConfig } from "@/config";
import "./cursor.css";

const FRAME_MS = 333;
const SIZE = 32;
const EDGE = 4;

// 元件原本的游標對應到哪一類圖檔；未列出的維持原樣
const KINDS: Record<string, string> = {
  auto: "auto",
  default: "normal",
  help: "normal",
  pointer: "pointer",
  progress: "loading",
  wait: "loading",
  text: "text",
  move: "move",
  grab: "move",
  grabbing: "move",
  "not-allowed": "no",
};
const ANIMATED = ["pointer", "loading"];

const range = document.createRange();

/** 座標是否落在元素自身的文字上 */
const isOnText = (element: Element, x: number, y: number) =>
  [...element.childNodes].some((node) => {
    if (node.nodeType !== Node.TEXT_NODE || !node.nodeValue?.trim())
      return false;
    range.selectNodeContents(node);
    return [...range.getClientRects()].some(
      (rect) =>
        x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
    );
  });

/** 依滑鼠所在元素原本的游標換成同類圖檔，回傳停用函式 */
const setupCursor = () => {
  const root = document.documentElement;
  const image = document.createElement("div");
  image.className = "edge-cursor";
  image.hidden = true;
  document.body.append(image);

  let target: HTMLElement | SVGElement | null = null;
  let kind: string | undefined;
  let alt = false;
  let x = 0;
  let y = 0;

  const unmark = () => {
    target?.removeAttribute("data-cursor");
    target?.removeAttribute("data-cursor-edge");
  };

  const leave = () => {
    unmark();
    target = null;
    image.hidden = true;
  };

  const render = () => {
    if (!target) return;
    let name = kind;
    // 指定了 cursor 後瀏覽器不會在文字上自動換成 I 形，需自行判斷
    if (kind === "auto") name = isOnText(target, x, y) ? "text" : "normal";
    if (!name) {
      image.hidden = true;
      return;
    }
    if (alt && ANIMATED.includes(name)) name += "-alt";
    if (target.dataset.cursor !== name) target.dataset.cursor = name;

    // 游標圖只要超出可視範圍，Chrome 就會改用系統游標；靠近視窗邊緣時改以元素顯示
    const { clientWidth, clientHeight } = root;
    let url: string | undefined;
    let left = 0;
    let top = 0;
    if (Math.min(x, y, clientWidth - x, clientHeight - y) < SIZE + EDGE) {
      const value = getComputedStyle(root).getPropertyValue(`--cursor-${name}`);
      const match = value.trim().match(/^(url\(.+?\)) (\d+) (\d+)/);
      if (match) {
        left = x - Number(match[2]);
        top = y - Number(match[3]);
        const space = Math.min(
          left,
          top,
          clientWidth - left - SIZE,
          clientHeight - top - SIZE
        );
        if (space < EDGE) url = match[1];
      }
    }
    image.hidden = !url;
    target.toggleAttribute("data-cursor-edge", !!url);
    if (!url) return;
    image.style.backgroundImage = url;
    image.style.transform = `translate(${left}px, ${top}px)`;
  };

  const handleMove = (event: PointerEvent) => {
    const element = event.target;
    // 觸控沒有游標；滑鼠進入 iframe 後收不到移動事件，由系統游標接手
    if (
      event.pointerType !== "mouse" ||
      !(element instanceof HTMLElement || element instanceof SVGElement) ||
      element.tagName === "IFRAME"
    ) {
      leave();
      return;
    }
    x = event.clientX;
    y = event.clientY;
    if (element !== target) {
      // 先移除標記，才讀得到元素原本的游標
      unmark();
      target = element;
      kind = KINDS[getComputedStyle(element).cursor];
    }
    render();
  };

  const handleOut = (event: PointerEvent) => {
    if (!event.relatedTarget) leave();
  };

  const options = { capture: true, passive: true };
  document.addEventListener("pointerover", handleMove, options);
  document.addEventListener("pointermove", handleMove, options);
  document.addEventListener("pointerout", handleOut, options);

  // 瀏覽器不支援 .ani，兩格動畫改以切換圖檔播放
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const timer = reduced
    ? undefined
    : setInterval(() => {
        alt = !alt;
        if (!document.hidden && kind && ANIMATED.includes(kind)) render();
      }, FRAME_MS);

  return () => {
    clearInterval(timer);
    document.removeEventListener("pointerover", handleMove, options);
    document.removeEventListener("pointermove", handleMove, options);
    document.removeEventListener("pointerout", handleOut, options);
    leave();
    image.remove();
  };
};

/**
 * 自訂滑鼠游標
 *
 * 圖片設定維持預設值時使用內建的 Shooting Stars，改過則換成指定的圖片，清空則使用系統游標。
 */
export function CustomCursor() {
  const { enableCustomCursor, cursorNormalUrl, cursorPointerUrl } =
    useAppConfig();

  useEffect(() => {
    if (!enableCustomCursor) return;

    const { style } = document.documentElement;
    const override = (names: string[], url: string, builtin: string, fallback: string) => {
      const value = (url || "").trim();
      if (value === builtin) return;
      for (const name of names) {
        style.setProperty(
          name,
          value
            ? `url(${JSON.stringify(new URL(value, document.baseURI).href)}) 0 0, ${fallback}`
            : fallback
        );
      }
    };
    const normal = ["--cursor-normal"];
    const pointer = ["--cursor-pointer", "--cursor-pointer-alt"];
    override(normal, cursorNormalUrl, DEFAULT_CONFIG.cursorNormalUrl, "auto");
    override(pointer, cursorPointerUrl, DEFAULT_CONFIG.cursorPointerUrl, "pointer");
    const stop = setupCursor();

    return () => {
      stop();
      [...normal, ...pointer].forEach((name) => style.removeProperty(name));
    };
  }, [enableCustomCursor, cursorNormalUrl, cursorPointerUrl]);

  return null;
}
