export type PingLevel = "good" | "fair" | "poor" | "down" | "none";

/** 依延遲（毫秒）與丟包率（%）判斷線路狀況；延遲小於 0 代表逾時 */
export const pingLevel = (latency: number, loss: number): PingLevel => {
  if (latency < 0 || loss >= 100) return "down";
  if (loss >= 10 || latency > 250) return "poor";
  if (loss > 1 || latency > 120) return "fair";
  return "good";
};

export const formatLoss = (loss: number) =>
  `${loss > 0 && loss < 10 ? loss.toFixed(1) : loss.toFixed(0)}%`;
