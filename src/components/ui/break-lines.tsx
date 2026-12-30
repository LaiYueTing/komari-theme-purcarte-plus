import { memo } from "react";
import { usePlotArea, useXAxisScale } from "recharts";

/**
 * 圖表的斷點直線，同色的合併成一條路徑。
 * 每個斷點各放一個 ReferenceLine 時，數量一多整個圖表會卡住
 */
export const BreakLines = memo(({ points }: { points: { x: number; color: string }[] }) => {
  const scale = useXAxisScale();
  const area = usePlotArea();
  if (!scale || !area) return null;
  const paths = new Map<string, string>();
  for (const { x, color } of points) {
    const left = scale(x);
    if (left === undefined || left < area.x || left > area.x + area.width) continue;
    paths.set(color, `${paths.get(color) ?? ""}M${left},${area.y}v${area.height}`);
  }
  return (
    <g fill="none" strokeWidth={1.5} strokeOpacity={0.6}>
      {[...paths].map(([color, d]) => (
        <path key={color} d={d} stroke={color} />
      ))}
    </g>
  );
});
BreakLines.displayName = "BreakLines";
