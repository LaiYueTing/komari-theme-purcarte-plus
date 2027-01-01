import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { ChevronDown } from "lucide-react";
import { cn } from "@/utils";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { usePingGroupOpen } from "@/hooks/usePingGroupOpen";
import { PING_BAR_COUNT, PING_BAR_SPAN, usePingHistory, type PingBar } from "@/hooks/usePingHistory";
import type { RpcPingStat } from "@/types/rpc";
import { pageScroller } from "@/utils/pageScroller";
import { parsePingGroups, type PingGroup } from "@/utils/pingGroups";
import { formatLoss, pingLevel, type PingLevel } from "@/utils/pingLevel";
import "./nodePing.css";

type StripKind = "latency" | "loss";

interface NodePingProps {
  uuid: string;
  ping?: Record<string, RpcPingStat>;
  isOnline: boolean;
  /** 離線且沒有資料時仍列出分組內的線路，避免並排的卡片底部留白 */
  keepOffline?: boolean;
  className?: string;
}

const EMPTY_BARS: PingBar[] = Array.from({ length: PING_BAR_COUNT }, (_, index) => ({
  time: index,
  latency: null,
  loss: null,
}));

const barLevel = ({ latency, loss }: PingBar, kind: StripKind): PingLevel => {
  if (loss === null) return "none";
  if (loss >= 100) return "down";
  if (kind === "loss") return loss > 0 ? "fair" : "good";
  return pingLevel(latency ?? -1, 0);
};

const Bars = memo(
  ({ bars, kind, active }: { bars: PingBar[]; kind: StripKind; active: number | null }) => (
    <div className="node-ping-bars" data-picking={active !== null || undefined} aria-hidden="true">
      {bars.map((bar, index) => {
        const partial = kind === "loss" && bar.loss && bar.loss < 100;
        return (
          <i
            key={bar.time}
            data-level={barLevel(bar, kind)}
            data-active={index === active || undefined}
            style={
              partial
                ? {
                    // 依丟包比例由上往下填色，比例很小時仍保留可辨識的高度
                    background: `linear-gradient(to bottom, var(--ping-fair) ${Math.max(
                      30,
                      bar.loss!
                    )}%, var(--ping-good) 0)`,
                  }
                : undefined
            }
          />
        );
      })}
    </div>
  )
);
Bars.displayName = "PingBars";

const PingStrip = ({
  bars,
  kind,
  label,
  children,
}: {
  bars?: PingBar[];
  kind: StripKind;
  label: string;
  children: ReactNode;
}) => {
  const { t, i18n } = useLocale();
  const boxRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const bar = active === null ? undefined : bars?.[active];
  const picking = bar !== undefined;

  // 觸控沒有「移開」的動作，改為點擊其他位置時收起
  useEffect(() => {
    if (!picking) return;
    const close = (event: globalThis.PointerEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setActive(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [picking]);

  const timeFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language, {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }),
    [i18n.language]
  );

  const pick = (event: PointerEvent) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box || !bars) return;
    const index = Math.floor(((event.clientX - box.left) / box.width) * bars.length);
    setActive(Math.min(bars.length - 1, Math.max(0, index)));
  };

  const describe = ({ latency, loss }: PingBar) => {
    if (loss === null) return t("node.pingNoData");
    if (kind === "loss") return `${t("node.pingLoss")} ${formatLoss(loss)}`;
    return latency === null ? t("node.pingTimeout") : `${Math.round(latency)} ms`;
  };

  // 提示框以整列寬度定位，避免超出卡片
  const position = {
    "--ping-side": kind === "loss" ? 1 : 0,
    "--ping-at": bars && active !== null ? (active + 0.5) / bars.length : 0,
  } as CSSProperties;

  return (
    <div
      ref={boxRef}
      className="node-ping-strip"
      role="img"
      aria-label={label}
      onPointerMove={pick}
      onPointerDown={pick}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setActive(null);
      }}>
      <div className="node-ping-head">{children}</div>
      <Bars bars={bars || EMPTY_BARS} kind={kind} active={active} />
      {bar && (
        <>
          <span className="node-ping-tip" style={position}>
            {timeFormat.format(bar.time)} – {timeFormat.format(bar.time + PING_BAR_SPAN)}
            <b>{describe(bar)}</b>
          </span>
          <span className="node-ping-tip-arrow" style={position} />
        </>
      )}
    </div>
  );
};

interface PingLine {
  id: string;
  name: string;
  shortName: string;
  latency: string;
  latencyLevel: PingLevel;
  loss: string;
  lossLevel: PingLevel;
}

const PingLineRow = ({ line, bars }: { line: PingLine; bars?: PingBar[] }) => {
  const { t } = useLocale();
  return (
    <div className="node-ping-line">
      <PingStrip
        bars={bars}
        kind="latency"
        label={`${line.name}，${t("node.pingLatencyHistory")}，${line.latency}`}>
        <span className="node-ping-name">{line.name}</span>
        <b data-level={line.latencyLevel}>{line.latency}</b>
      </PingStrip>
      <PingStrip
        bars={bars}
        kind="loss"
        label={`${line.name}，${t("node.pingLossHint")}，${line.loss}`}>
        <span className="node-ping-name" title={t("node.pingLossHint")}>
          {t("node.pingLoss")}
        </span>
        <b data-level={line.lossLevel}>{line.loss}</b>
      </PingStrip>
    </div>
  );
};

/** 可縮小的線路分組；縮小時只留一行目前延遲 */
const PingGroupSection = ({
  group,
  lines,
  children,
}: {
  group: PingGroup;
  lines: PingLine[];
  children: ReactNode;
}) => {
  const { t } = useLocale();
  const [open, toggle] = usePingGroupOpen(group.title, !group.collapsed);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // 所有卡片會一起開合，補回上方卡片的高度變化，讓點擊的位置留在原處
  const handleToggle = () => {
    const button = buttonRef.current!;
    const before = button.getBoundingClientRect().top;
    flushSync(toggle);
    pageScroller(button).scrollBy({
      top: button.getBoundingClientRect().top - before,
      behavior: "instant",
    });
  };

  return (
    <div className="node-ping-group">
      <button
        ref={buttonRef}
        type="button"
        className="node-ping-toggle"
        aria-expanded={open}
        title={t(open ? "node.pingCollapse" : "node.pingExpand")}
        onClick={handleToggle}>
        <span className="node-ping-title">{group.title}</span>
        {!open && (
          <span className="node-ping-brief">
            {lines.map((line) => (
              <span key={line.id}>
                {line.shortName}
                <b data-level={line.latencyLevel}>{line.latency.replace(" ms", "")}</b>
              </span>
            ))}
          </span>
        )}
        <ChevronDown aria-hidden="true" />
      </button>
      {open && children}
    </div>
  );
};

/** 卡片底部的線路狀況：數字為目前延遲與近一小時丟包率，長條為每個時段的紀錄 */
export const NodePing = memo(({ uuid, ping, isOnline, keepOffline, className }: NodePingProps) => {
  const { t } = useLocale();
  const { cardPingGroups } = useAppConfig();
  const groups = useMemo(() => parsePingGroups(cardPingGroups), [cardPingGroups]);
  const barsOf = usePingHistory(uuid);

  const lines = Object.entries(ping || {})
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([id, stat]): PingLine => {
      const latencyLevel = isOnline
        ? pingLevel(stat.latest, stat.loss >= 100 ? 100 : 0)
        : "none";
      const lossLevel = isOnline ? pingLevel(0, stat.loss) : "none";
      return {
        id,
        name: stat.name,
        shortName: stat.name,
        latencyLevel,
        lossLevel,
        latency:
          latencyLevel === "none"
            ? t("node.notAvailable")
            : latencyLevel === "down"
            ? t("node.pingTimeout")
            : `${stat.latest} ms`,
        loss: lossLevel === "none" ? t("node.notAvailable") : formatLoss(stat.loss),
      };
    });
  if (lines.length === 0 && keepOffline && !isOnline) {
    const notAvailable = t("node.notAvailable");
    const names = new Set(
      groups.flatMap(({ members }) => members.map(({ name }) => name))
    );
    names.forEach((name) =>
      lines.push({
        id: name,
        name,
        shortName: name,
        latency: notAvailable,
        latencyLevel: "none",
        loss: notAvailable,
        lossLevel: "none",
      })
    );
  }
  if (lines.length === 0) return null;

  const renderLine = (line: PingLine) => (
    <PingLineRow key={line.id} line={line} bars={barsOf(line.id)} />
  );
  const grouped = new Set(
    groups.flatMap(({ members }) => members.map(({ name }) => name))
  );

  return (
    <div className={cn("node-ping", className)} data-section="ping">
      {groups.map((group) => {
        const groupLines = group.members.flatMap(({ name, shortName }) =>
          lines
            .filter((line) => line.name === name)
            .map((line) => ({ ...line, shortName }))
        );
        return (
          groupLines.length > 0 && (
            <PingGroupSection key={group.title} group={group} lines={groupLines}>
              {groupLines.map(renderLine)}
            </PingGroupSection>
          )
        );
      })}
      {lines.filter(({ name }) => !grouped.has(name)).map(renderLine)}
    </div>
  );
});
NodePing.displayName = "NodePing";
