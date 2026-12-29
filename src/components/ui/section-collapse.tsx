import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import "./section-collapse.css";

const DURATION = 340;

/** 帶高度動畫的開合區塊；完全收起後移除內容，不再佔用效能 */
export const SectionCollapse = ({
  open,
  children,
}: {
  open: boolean;
  children: ReactNode;
}) => {
  const [previous, setPrevious] = useState(open);
  const [phase, setPhase] = useState<"open" | "closed" | "moving">(
    open ? "open" : "closed"
  );
  const ref = useRef<HTMLDivElement>(null);
  if (open !== previous) {
    setPrevious(open);
    setPhase("moving");
  }

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    // 剛掛載時先讓瀏覽器記下收起的高度，接著改變狀態才會有轉場
    if (element.dataset.expanded === undefined) {
      element.dataset.expanded = String(open && phase === "open");
      void element.offsetHeight;
    }
    element.dataset.expanded = String(open);
  }, [open, phase]);

  useEffect(() => {
    const timer = setTimeout(() => setPhase(open ? "open" : "closed"), DURATION);
    return () => clearTimeout(timer);
  }, [open]);

  if (phase === "closed") return null;
  return (
    <div
      ref={ref}
      className="section-collapse"
      data-settled={phase === "open"}
      // 一開始就展開時直接套用，避免載入或返回頁面時重播動畫
      data-expanded={phase === "open" || undefined}>
      <div>{children}</div>
    </div>
  );
};
