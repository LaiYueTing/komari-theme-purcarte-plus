import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "@/config/hooks";
import type { TrafficPoint } from "@/hooks/useTrafficHistory";
import { formatBytes } from "@/utils";

const AXIS_HEIGHT = 18;
const TOP_SPACE = 8;
const LABEL_WIDTH = 52;
const STEPS = [1, 2, 4, 5, 10, 20, 50, 100, 200, 500, 1000];

/** 取略大於最大值、換算後好讀的刻度上限 */
const niceMax = (value: number) => {
  let unit = 1;
  while (value / unit >= 1000) unit *= 1024;
  const step = STEPS.find((item) => item * unit >= value) || 1000;
  return Math.max(step * unit, 1024);
};

type Coordinate = [number, number];

/** 單調三次曲線：平滑但不會在資料點之間超出實際數值 */
const linePath = (points: Coordinate[]) => {
  if (points.length === 0) return "";
  if (points.length === 1) return `M${points[0]}h0.01`;
  const slopes = points
    .slice(1)
    .map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  const tangents = points.map((_, i) => {
    if (i === 0) return slopes[0];
    if (i === points.length - 1) return slopes[i - 1];
    const [a, b] = [slopes[i - 1], slopes[i]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return points
    .map(([x, y], i) => {
      if (i === 0) return `M${x},${y}`;
      const [px, py] = points[i - 1];
      const third = (x - px) / 3;
      return `C${px + third},${py + tangents[i - 1] * third} ${x - third},${
        y - tangents[i] * third
      } ${x},${y}`;
    })
    .join("");
};

/** 沒有資料的時段不連線 */
const segmentsOf = (values: (number | null)[], place: (v: number, i: number) => Coordinate) => {
  const segments: Coordinate[][] = [];
  let current: Coordinate[] | null = null;
  values.forEach((value, index) => {
    if (value === null) {
      current = null;
      return;
    }
    if (!current) segments.push((current = []));
    current.push(place(value, index));
  });
  return segments;
};

export const TrafficChart = ({ points }: { points: TrafficPoint[] }) => {
  const { t, i18n } = useLocale();
  const gradient = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [active, setActive] = useState<number | null>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const update = () =>
      setSize({ width: box.clientWidth, height: box.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const timeFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language, {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }),
    [i18n.language]
  );

  const { width, height } = size;
  const bottom = height - AXIS_HEIGHT;
  const max = niceMax(
    Math.max(0, ...points.flatMap((point) => [point.up || 0, point.down || 0]))
  );
  const xOf = (index: number) =>
    LABEL_WIDTH + (index / Math.max(1, points.length - 1)) * (width - LABEL_WIDTH - 2);
  const yOf = (value: number) =>
    bottom - (value / max) * (bottom - TOP_SPACE);

  const series = (["down", "up"] as const).map((key) => ({
    key,
    segments: segmentsOf(
      points.map((point) => point[key]),
      (value, index) => [xOf(index), yOf(value)]
    ),
  }));
  const hasData = series.some((item) => item.segments.length > 0);
  const ready = width > 0 && height > 0 && hasData;
  const selected = active === null ? undefined : points[active];

  const pick = (clientX: number) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box || points.length === 0) return;
    const ratio =
      (clientX - box.left - LABEL_WIDTH) / (box.width - LABEL_WIDTH - 2);
    setActive(
      Math.min(points.length - 1, Math.max(0, Math.round(ratio * (points.length - 1))))
    );
  };
  const speed = (value: number | null) =>
    value === null ? "—" : formatBytes(value, true, 1);

  // 時間刻度：頭、尾與中間等分，窄畫面減少數量
  const tickCount = width < 420 ? 3 : 5;
  const ticks = Array.from({ length: tickCount }, (_, i) =>
    Math.round((i / (tickCount - 1)) * (points.length - 1))
  );

  return (
    <div
      ref={boxRef}
      className="overview-chart"
      tabIndex={0}
      role="img"
      aria-label={`${t("enhanced.overview.liveTraffic")}，${t("enhanced.overview.lastHour")}`}
      onPointerMove={(event) => pick(event.clientX)}
      onPointerDown={(event) => pick(event.clientX)}
      onPointerLeave={() => setActive(null)}
      onBlur={() => setActive(null)}
      onKeyDown={(event) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (!step || points.length === 0) return;
        event.preventDefault();
        setActive((current) =>
          Math.min(
            points.length - 1,
            Math.max(0, (current ?? points.length - 1) + step)
          )
        );
      }}>
      {!hasData && (
        <span className="overview-chart-empty">
          {t("enhanced.overview.collecting")}
        </span>
      )}
      {ready && (
        <svg width={width} height={height} aria-hidden="true">
          <defs>
            {series.map(({ key }) => (
              <linearGradient key={key} id={`${gradient}-${key}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor={`var(--overview-${key})`} stopOpacity="0.26" />
                <stop offset="1" stopColor={`var(--overview-${key})`} stopOpacity="0.02" />
              </linearGradient>
            ))}
          </defs>
          {[1, 0.5, 0].map((ratio) => (
            <line
              key={ratio}
              className="overview-chart-grid"
              x1={LABEL_WIDTH}
              x2={width}
              y1={yOf(max * ratio)}
              y2={yOf(max * ratio)}
            />
          ))}
          {series.map(({ key, segments }) =>
            segments.map((segment, index) => {
              const d = linePath(segment);
              return (
                <g key={`${key}-${index}`}>
                  {segment.length > 1 && (
                    <path
                      d={`${d}L${segment[segment.length - 1][0]},${bottom}L${segment[0][0]},${bottom}Z`}
                      fill={`url(#${gradient}-${key})`}
                    />
                  )}
                  <path
                    d={d}
                    className="overview-chart-line"
                    stroke={`var(--overview-${key})`}
                  />
                </g>
              );
            })
          )}
          {[1, 0.5].map((ratio) => (
            <text key={ratio} className="overview-chart-text" x={0} y={yOf(max * ratio) + 4}>
              {formatBytes(max * ratio, true, 1)}
            </text>
          ))}
          {ticks.map((tick, index) => (
            <text
              key={tick}
              className="overview-chart-text"
              x={xOf(tick)}
              y={height - 4}
              textAnchor={
                index === 0 ? "start" : index === ticks.length - 1 ? "end" : "middle"
              }>
              {timeFormat.format(points[tick].time)}
            </text>
          ))}
          {selected && active !== null && (
            <>
              <line
                className="overview-chart-cross"
                x1={xOf(active)}
                x2={xOf(active)}
                y1={TOP_SPACE - 8}
                y2={bottom}
              />
              {(["down", "up"] as const).map((key) => {
                const value = selected[key];
                return value === null ? null : (
                  <circle
                    key={key}
                    className="overview-chart-dot"
                    cx={xOf(active)}
                    cy={yOf(value)}
                    r={4}
                    fill={`var(--overview-${key})`}
                  />
                );
              })}
            </>
          )}
        </svg>
      )}
      {ready && selected && active !== null && (
        <div
          className="overview-chart-tip"
          style={
            xOf(active) > width / 2
              ? { right: width - xOf(active) + 10 }
              : { left: xOf(active) + 10 }
          }>
          <span>{timeFormat.format(selected.time)}</span>
          {(["up", "down"] as const).map((key) => (
            <span key={key} className="overview-chart-tip-row">
              <i style={{ background: `var(--overview-${key})` }} />
              <b>{speed(selected[key])}</b>
              {t(`enhanced.overview.${key === "up" ? "upload" : "download"}`)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
