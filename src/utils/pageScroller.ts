/** 取得元素所在的捲動容器：電腦版為頁面內的捲動區，手機版為瀏覽器頁面本身 */
export const pageScroller = (element: Element) =>
  element.closest("[data-radix-scroll-area-viewport]") ??
  document.scrollingElement!;
