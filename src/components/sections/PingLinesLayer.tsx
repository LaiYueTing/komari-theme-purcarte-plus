import { memo, useMemo } from "react";
import {
  Curve,
  usePlotArea,
  useActiveTooltipDataPoints,
  useXAxisScale,
  useYAxisScale,
  ZIndexLayer,
} from "recharts";
import { isValue, type PingChartRow, type PingSeries } from "@/utils/pingChart";

interface PingLinesLayerProps {
  rows: PingChartRow[];
  series: PingSeries[];
  connectNulls: boolean;
  breakPoints: { x: number; color: string }[];
}

/**
 * 一次畫出所有線條。每條線各用一個 Recharts 的 Line 時，
 * 載入與滑鼠移動都要逐條重算，上百條線會讓頁面卡住。
 */
export const PingLinesLayer = memo(
  ({ rows, series, connectNulls, breakPoints }: PingLinesLayerProps) => {
    const xScale = useXAxisScale();
    const yScale = useYAxisScale();
    const plot = usePlotArea();

    const curves = useMemo(() => {
      if (!xScale || !yScale) return null;
      const xs = rows.map(({ time }) => xScale(time) ?? null);
      return series.map(({ key, color }) => (
        <Curve
          key={key}
          type="monotone"
          layout="horizontal"
          connectNulls={connectNulls}
          points={rows.map(({ row }, index) => ({
            x: xs[index],
            y: isValue(row[key]) ? yScale(row[key]) ?? null : null,
          })) as any}
          stroke={color}
          strokeWidth={2}
          fill="none"
        />
      ));
    }, [rows, series, connectNulls, xScale, yScale]);

    if (!xScale || !plot) return null;
    return (
      <ZIndexLayer zIndex={400}>
        {breakPoints.map(({ x: time, color }, index) => {
          const x = xScale(time);
          if (x === undefined || x < plot.x || x > plot.x + plot.width) return null;
          return (
            <line
              key={index}
              x1={x}
              x2={x}
              y1={plot.y}
              y2={plot.y + plot.height}
              stroke={color}
              strokeWidth={1.5}
              strokeOpacity={0.6}
            />
          );
        })}
        {curves}
      </ZIndexLayer>
    );
  }
);
PingLinesLayer.displayName = "PingLinesLayer";

/** 滑鼠所在時間點上，每條線的圓點 */
export const PingActiveDots = memo(({ series }: { series: PingSeries[] }) => {
  const xScale = useXAxisScale();
  const yScale = useYAxisScale();
  const active = useActiveTooltipDataPoints<PingChartRow>()?.[0];
  const x = active && xScale?.(active.time);
  if (!active || !yScale || x === undefined) return null;

  return (
    <ZIndexLayer zIndex={1100}>
      {series.map(({ key, color }) => {
        const value = active.row[key];
        return (
          isValue(value) && (
            <circle
              key={key}
              cx={x}
              cy={yScale(value)}
              r={4}
              fill={color}
              stroke="#fff"
              strokeWidth={2}
            />
          )
        );
      })}
    </ZIndexLayer>
  );
});
PingActiveDots.displayName = "PingActiveDots";
