export interface PingSeries {
  key: string;
  name: string;
  color: string;
}

/** 交給圖表的精簡資料：只留座標軸需要的時間與最大值，完整資料放在 row */
export interface PingChartRow {
  time: number;
  max: number | null;
  row: Record<string, any>;
}

export const isValue = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

export const toPingChartRows = (
  rows: Record<string, any>[],
  series: PingSeries[]
): PingChartRow[] =>
  rows.map((row) => {
    let max: number | null = null;
    for (const { key } of series) {
      const value = row[key];
      if (isValue(value) && (max === null || value > max)) max = value;
    }
    return { time: row.time, max, row };
  });
