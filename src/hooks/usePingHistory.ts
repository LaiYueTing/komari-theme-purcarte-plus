import { useSyncExternalStore } from "react";
import { apiService, type PingSample } from "@/services/api";

const MINUTE = 60_000;
export const PING_BAR_COUNT = 20;
const REFRESH_INTERVAL = MINUTE;
const RELOAD_AFTER = 30 * MINUTE;

/** 每一格涵蓋的時間長度 */
export const PING_BAR_SPAN = 3 * MINUTE;

export interface PingBar {
  time: number;
  // 該時段成功樣本的平均延遲；全部逾時或沒有資料時為 null
  latency: number | null;
  // 該時段的丟包率（0-100）；沒有資料時為 null
  loss: number | null;
}

type PingHistory = Map<string, PingBar[]>;

const historyKey = (uuid: string, taskId: string) => `${uuid}:${taskId}`;

/** 將樣本依時段彙整；同一時段的平均延遲只計入成功的樣本 */
const toBars = (samples: PingSample[]) => {
  const sums = new Map<
    string,
    Map<number, { total: number; success: number; count: number }>
  >();
  samples.forEach(({ uuid, taskId, time, latency, loss, count }) => {
    const key = historyKey(uuid, taskId);
    const line = sums.get(key) || new Map();
    const slot = Math.floor(time / PING_BAR_SPAN) * PING_BAR_SPAN;
    const sum = line.get(slot) || { total: 0, success: 0, count: 0 };
    const success = latency === null ? 0 : count * (1 - loss);
    sum.total += (latency || 0) * success;
    sum.success += success;
    sum.count += count;
    line.set(slot, sum);
    sums.set(key, line);
  });
  return new Map(
    [...sums].map(([key, line]) => [
      key,
      new Map(
        [...line].map(([time, { total, success, count }]): [number, PingBar] => [
          time,
          {
            time,
            latency: success > 0 ? total / success : null,
            loss: (1 - success / count) * 100,
          },
        ])
      ),
    ])
  );
};

/** 所有卡片共用一份近一小時的線路歷史，只在有卡片顯示時更新 */
class PingHistoryStore {
  private lines = new Map<string, Map<number, PingBar>>();
  private snapshot: PingHistory = new Map();
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private latest = 0;
  private loadedAt = 0;
  private loading = false;

  getSnapshot = () => this.snapshot;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    if (this.listeners.size === 1) {
      this.refresh();
      this.timer = setInterval(this.refresh, REFRESH_INTERVAL);
      document.addEventListener("visibilitychange", this.refresh);
    }
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) {
        clearInterval(this.timer);
        document.removeEventListener("visibilitychange", this.refresh);
      }
    };
  };

  private refresh = () => {
    // 預留些許誤差，避免計時器提早幾毫秒觸發時略過一次更新
    const stale = Date.now() - this.loadedAt > REFRESH_INTERVAL - 1000;
    if (!document.hidden && !this.loading && stale) void this.load();
  };

  private async load() {
    this.loading = true;
    // 以送出查詢的時間為準，查詢較久時才不會略過下一次更新
    const startedAt = Date.now();
    try {
      // 已有資料時，只重新取得最後兩個時段
      const since =
        this.latest > 0 && Date.now() - this.loadedAt < RELOAD_AFTER
          ? this.latest - PING_BAR_SPAN
          : undefined;
      const samples = await apiService.getPingSamples(
        since,
        PING_BAR_COUNT * PING_BAR_SPAN
      );
      if (samples.length === 0) return;
      this.loadedAt = startedAt;
      this.merge(toBars(samples), since === undefined);
    } finally {
      this.loading = false;
    }
  }

  private merge(updates: Map<string, Map<number, PingBar>>, replace: boolean) {
    if (replace) this.lines = new Map();
    updates.forEach((bars, key) => {
      this.lines.set(key, new Map([...(this.lines.get(key) || []), ...bars]));
      this.latest = Math.max(this.latest, ...bars.keys());
    });
    const first = this.latest - (PING_BAR_COUNT - 1) * PING_BAR_SPAN;
    const next: PingHistory = new Map();
    this.lines.forEach((bars, key) => {
      bars.forEach((_, time) => {
        if (time < first) bars.delete(time);
      });
      next.set(
        key,
        Array.from({ length: PING_BAR_COUNT }, (_, index) => {
          const time = first + index * PING_BAR_SPAN;
          return bars.get(time) || { time, latency: null, loss: null };
        })
      );
    });
    this.snapshot = next;
    this.listeners.forEach((listener) => listener());
  }
}

const store = new PingHistoryStore();

/** 取得指定節點各線路近一小時的時段資料 */
export const usePingHistory = (uuid: string) => {
  const history = useSyncExternalStore(store.subscribe, store.getSnapshot);
  return (taskId: string) => history.get(historyKey(uuid, taskId));
};
