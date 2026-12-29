import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronUp } from "lucide-react";
import Flag from "@/components/sections/Flag";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useLiveData } from "@/contexts/LiveDataContext";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { cn, formatBytes } from "@/utils";
import { project } from "@/utils/mapProjection";
import { layoutLabels } from "@/utils/labelLayout";
import { resolveNodeLocation, type NodeLocation } from "@/utils/nodeLocation";
import type { NodeData } from "@/types/node";
import "./worldMap.css";

type Outlines = Record<string, string>;
type Status = "online" | "partial" | "offline" | "pending";

interface Place extends NodeLocation {
  nodes: NodeData[];
  point: [number, number];
}

const COMPACT_WIDTH = 640;

const placeStatus = (online: number, total: number, ready: boolean): Status => {
  if (!ready) return "pending";
  if (online === 0) return "offline";
  return online < total ? "partial" : "online";
};

const speed = (value: number) => formatBytes(value, true);

// 標籤空間有限，速率最多三位數並省略單位的「B/s」
const shortSpeed = (value: number) => {
  const units = ["B", "K", "M", "G", "T"];
  let index = 0;
  let amount = value;
  while (amount >= 999.5 && index < units.length - 1) {
    amount /= 1024;
    index++;
  }
  const digits = index === 0 || amount >= 99.95 ? 0 : 1;
  return `${amount.toFixed(digits)}${units[index]}`;
};

const labelWidth = (label: string, compact: boolean) => {
  if (compact) return 48;
  const text = [...label].reduce(
    (sum, char) => sum + (char.charCodeAt(0) > 255 ? 13 : 7.5),
    0
  );
  return Math.max(118, Math.ceil(text + 72));
};

const Land = memo(
  ({ outlines, active }: { outlines: Outlines; active: string }) => {
    const codes = active.split(",");
    return (
      <>
        <path className="world-map-land" d={outlines._} />
        {Object.entries(outlines).map(([code, d]) =>
          code === "_" ? null : (
            <path
              key={code}
              d={d}
              className={
                codes.includes(code)
                  ? "world-map-land world-map-land-active"
                  : "world-map-land"
              }
            />
          )
        )}
      </>
    );
  }
);
Land.displayName = "Land";

export function WorldMap({ onHide }: { onHide: () => void }) {
  const { nodes } = useNodeData();
  const { liveData } = useLiveData();
  const { worldMapHub } = useAppConfig();
  const { t, i18n } = useLocale();

  const [outlines, setOutlines] = useState<Outlines | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [activeId, setActiveId] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // 輪廓資料較大，顯示地圖時才載入
  useEffect(() => {
    let cancelled = false;
    import("@/assets/world-map.json").then((module) => {
      if (!cancelled) setOutlines(module.default as Outlines);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const places = useMemo(() => {
    const map = new Map<string, Place>();
    nodes.forEach((node) => {
      const location = resolveNodeLocation(node, i18n.language);
      if (!location) return;
      const existing = map.get(location.id);
      if (existing) existing.nodes.push(node);
      else
        map.set(location.id, {
          ...location,
          nodes: [node],
          point: project(location.lat, location.lng),
        });
    });
    return [...map.values()];
  }, [nodes, i18n.language]);
  const hasPlaces = places.length > 0;

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const update = () =>
      setSize({ width: stage.clientWidth, height: stage.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [hasPlaces]);

  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  const hub = useMemo(() => {
    const keyword = (worldMapHub || "").trim().toLowerCase();
    if (!keyword) return null;
    const find = (match: (name: string) => boolean) =>
      places.find((place) =>
        place.nodes.some((node) => match(node.name.toLowerCase()))
      );
    return (
      find((name) => name === keyword) ||
      find((name) => name.includes(keyword)) ||
      null
    );
  }, [places, worldMapHub]);

  const compact = size.width > 0 && size.width < COMPACT_WIDTH;

  // 依標記點的分布決定顯示範圍，並換算成畫面座標
  const view = useMemo(() => {
    const { width, height } = size;
    if (!width || !height || places.length === 0) return null;
    const xs = places.map((place) => place.point[0]);
    const ys = places.map((place) => place.point[1]);
    const padX = compact ? 34 : Math.min(230, width * 0.17);
    const padY = compact ? 46 : 84;
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    const unit = Math.max(
      spanX / Math.max(1, width - padX * 2),
      spanY / Math.max(1, height - padY * 2),
      // 節點集中在同一區時，至少顯示 100 度的範圍
      1000 / width
    );
    // 不超出整張世界地圖
    const scale = Math.min(unit, 3600 / width);
    const viewWidth = width * scale;
    const viewHeight = height * scale;
    const centerX = (Math.max(...xs) + Math.min(...xs)) / 2;
    const centerY = (Math.max(...ys) + Math.min(...ys)) / 2;
    const left = Math.min(Math.max(0, centerX - viewWidth / 2), 3600 - viewWidth);
    const top = centerY - viewHeight / 2;
    return { left, top, viewWidth, viewHeight, scale };
  }, [places, size, compact]);

  const layout = useMemo(() => {
    if (!view) return null;
    const points = Object.fromEntries(
      places.map((place) => [
        place.id,
        {
          x: (place.point[0] - view.left) / view.scale,
          y: (place.point[1] - view.top) / view.scale,
        },
      ])
    );
    const boxes = layoutLabels(
      places.map((place) => ({
        id: place.id,
        ...points[place.id],
        width: labelWidth(place.label, compact),
        height: compact ? 20 : 42,
      })),
      { width: size.width, height: size.height, top: 40 }
    );
    return { points, boxes };
  }, [places, view, size, compact]);

  if (!hasPlaces) return null;

  const states = Object.fromEntries(
    places.map((place) => {
      const online = place.nodes.filter((node) => liveData?.[node.uuid]?.online);
      const sum = (key: "net_out" | "net_in") =>
        online.reduce((total, node) => total + (liveData?.[node.uuid]?.[key] || 0), 0);
      return [
        place.id,
        {
          online: online.length,
          up: sum("net_out"),
          down: sum("net_in"),
          status: placeStatus(online.length, place.nodes.length, liveData !== null),
        },
      ];
    })
  );
  const activeCodes = [...new Set(places.map((place) => place.country))].join(",");
  const active = places.find((place) => place.id === activeId);

  const show = (id: string) => {
    clearTimeout(hoverTimer.current);
    setActiveId(id);
  };
  const hide = () => {
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setActiveId(null), 160);
  };

  const renderArc = (place: Place) => {
    if (!hub || !layout || place.id === hub.id) return null;
    const from = layout.points[place.id];
    const to = layout.points[hub.id];
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const lift = Math.min(distance * 0.28, size.height * 0.3);
    const d = `M${from.x},${from.y} Q${(from.x + to.x) / 2},${
      (from.y + to.y) / 2 - lift
    } ${to.x},${to.y}`;
    const offline = states[place.id].status === "offline";
    return (
      <g key={place.id}>
        <path
          d={d}
          className={cn("world-map-arc", offline && "world-map-arc-offline")}
        />
        {!offline && (
          <path
            d={d}
            pathLength={100}
            className="world-map-comet"
            style={{ animationDuration: `${(2.2 + distance / 320).toFixed(2)}s` }}
          />
        )}
      </g>
    );
  };

  const popup = (() => {
    if (!active || !layout) return null;
    const box = layout.boxes[active.id];
    const width = 232;
    const height = 20 + active.nodes.length * 40;
    const boxHeight = compact ? 20 : 42;
    const below = box.top + boxHeight + 6;
    const top =
      below + height > size.height ? Math.max(6, box.top - height - 6) : below;
    const left = Math.min(Math.max(6, box.left), size.width - width - 6);
    return (
      <div
        className="world-map-popup"
        style={{ left, top, width }}
        onPointerEnter={() => show(active.id)}
        onPointerLeave={hide}>
        {active.nodes.map((node) => {
          const stats = liveData?.[node.uuid];
          return (
            <Link
              key={node.uuid}
              to={`/instance/${node.uuid}`}
              className="world-map-popup-item">
              <span className="flex items-center gap-2 min-w-0">
                <i data-status={stats?.online ? "online" : "offline"} />
                <span className="truncate">{node.name}</span>
              </span>
              <span className="world-map-popup-meta">
                {stats?.online ? (
                  <>
                    <span>CPU {stats.cpu.toFixed(0)}%</span>
                    <span>↑ {speed(stats.net_out)}</span>
                    <span>↓ {speed(stats.net_in)}</span>
                  </>
                ) : (
                  t("node.offline")
                )}
              </span>
            </Link>
          );
        })}
      </div>
    );
  })();

  const onlinePlaces = Object.values(states).filter(
    (state) => state.status === "online" || state.status === "partial"
  ).length;

  return (
    <section className="world-map purcarte-blur theme-card-style">
      <header className="world-map-header">
        <span className="world-map-live">
          <i />
          LIVE
        </span>
        <span>{t("enhanced.worldMap.places", { count: onlinePlaces })}</span>
        <button type="button" onClick={onHide}>
          {t("enhanced.worldMap.hide")}
          <ChevronUp size={14} />
        </button>
      </header>

      <div className="world-map-stage" ref={stageRef}>
        {view && layout && (
          <>
            <svg
              className="world-map-svg"
              viewBox={`${view.left} ${view.top} ${view.viewWidth} ${view.viewHeight}`}
              preserveAspectRatio="none"
              aria-hidden="true">
              {outlines && <Land outlines={outlines} active={activeCodes} />}
            </svg>
            <svg
              className="world-map-svg"
              viewBox={`0 0 ${size.width} ${size.height}`}
              aria-hidden="true">
              {places.map(renderArc)}
              {places.map((place) => {
                const { x, y } = layout.points[place.id];
                const box = layout.boxes[place.id];
                return (
                  <line
                    key={place.id}
                    className="world-map-leader"
                    x1={x}
                    y1={y}
                    x2={box.anchorX}
                    y2={box.anchorY}
                  />
                );
              })}
              {places.map((place) => {
                const { x, y } = layout.points[place.id];
                return (
                  <g
                    key={place.id}
                    className="world-map-point"
                    data-status={states[place.id].status}
                    data-hub={place.id === hub?.id || undefined}
                    transform={`translate(${x} ${y})`}>
                    <circle className="world-map-pulse" r={compact ? 7 : 11} />
                    <circle className="world-map-halo" r={compact ? 4.5 : 7} />
                    <circle className="world-map-dot" r={compact ? 2.2 : 3.2} />
                  </g>
                );
              })}
            </svg>
            {places.map((place) => {
              const box = layout.boxes[place.id];
              const state = states[place.id];
              const total = place.nodes.length;
              return (
                <button
                  key={place.id}
                  type="button"
                  className="world-map-label"
                  data-status={state.status}
                  data-hub={place.id === hub?.id || undefined}
                  data-compact={compact || undefined}
                  style={{
                    left: box.left,
                    top: box.top,
                    width: labelWidth(place.label, compact),
                  }}
                  aria-label={`${place.label} ${state.online}/${total}`}
                  onPointerEnter={(event) =>
                    event.pointerType === "mouse" && show(place.id)
                  }
                  onPointerLeave={(event) =>
                    event.pointerType === "mouse" && hide()
                  }
                  onClick={() =>
                    setActiveId((current) =>
                      current === place.id && compact ? null : place.id
                    )
                  }
                  onBlur={hide}>
                  <span className="world-map-label-title">
                    <Flag flag={place.country} size="4" />
                    {!compact && <span className="truncate">{place.label}</span>}
                    <b>
                      {state.status === "partial" ? `${state.online}/${total}` : total}
                    </b>
                  </span>
                  {!compact && (
                    <span className="world-map-label-speed">
                      <span>↑ {shortSpeed(state.up)}</span>
                      <span>↓ {shortSpeed(state.down)}</span>
                    </span>
                  )}
                </button>
              );
            })}
            {popup}
          </>
        )}
      </div>
    </section>
  );
}
