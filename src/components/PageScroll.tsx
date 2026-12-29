import { useLayoutEffect, useRef, type ReactNode } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useIsMobile } from "@/hooks/useMobile";

const positions = new Map<string, number>();

/**
 * 頁面的捲動區。手機版使用瀏覽器原生捲動，網址列會自動收合、點狀態列可回到頂端。
 * 指定 rememberAs 時，返回該頁會回到上次的位置，否則從頂端開始。
 */
export const PageScroll = ({
  rememberAs,
  children,
}: {
  rememberAs?: string;
  children: ReactNode;
}) => {
  const isMobile = useIsMobile();
  const viewportRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const scroller = isMobile ? document.scrollingElement : viewportRef.current;
    if (!scroller) return;
    // 位置由這裡還原，避免與瀏覽器的自動還原互相干擾
    history.scrollRestoration = "manual";
    const top = (rememberAs && positions.get(rememberAs)) || 0;
    const restore = () => scroller.scrollTo({ top, behavior: "instant" });
    restore();
    if (!rememberAs) return;

    // 內容排版完成後再還原一次
    const timer = top > 0 ? setTimeout(restore, 100) : undefined;
    const target = isMobile ? window : scroller;
    const save = () => positions.set(rememberAs, scroller.scrollTop);
    target.addEventListener("scroll", save, { passive: true });
    return () => {
      clearTimeout(timer);
      target.removeEventListener("scroll", save);
    };
  }, [isMobile, rememberAs]);

  if (isMobile) return <>{children}</>;
  return (
    <ScrollArea className="h-full" viewportRef={viewportRef}>
      {children}
    </ScrollArea>
  );
};
