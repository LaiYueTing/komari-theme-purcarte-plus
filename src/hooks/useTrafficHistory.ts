import { useEffect, useMemo, useState } from "react";
import { apiService, getWsService } from "@/services/api";
import type { RpcNodeStatusMap } from "@/types/rpc";

const MINUTE = 60_000;
const WINDOW_MINUTES = 60;
const REFRESH_INTERVAL = 10 * MINUTE;
const STALE_AFTER = 2 * MINUTE;

export interface TrafficPoint {
  time: number;
  up: number | null;
  down: number | null;
}

// 每分鐘每個節點的 [上傳總和, 下載總和, 筆數]
type Bucket = Map<string, [number, number, number]>;
type Buckets = Map<number, Bucket>;

const serverMinute = (data: RpcNodeStatusMap) => {
  // 以面板回報的時間為準，避免訪客裝置時鐘不準時對不上歷史資料
  const times = Object.values(data)
    .filter((status) => status.online)
    .map((status) => Date.parse(status.time))
    .filter(Number.isFinite);
  return Math.floor((times.length ? Math.max(...times) : Date.now()) / MINUTE);
};

const addSample = (previous: Buckets, data: RpcNodeStatusMap): Buckets => {
  const minute = serverMinute(data);
  const next: Buckets = new Map();
  previous.forEach((bucket, key) => {
    if (key > minute - WINDOW_MINUTES) next.set(key, bucket);
  });
  const bucket: Bucket = new Map(previous.get(minute));
  Object.entries(data).forEach(([uuid, status]) => {
    if (!status.online) return;
    const [up, down, count] = bucket.get(uuid) || [0, 0, 0];
    bucket.set(uuid, [
      up + (status.net_out || 0),
      down + (status.net_in || 0),
      count + 1,
    ]);
  });
  next.set(minute, bucket);
  return next;
};

/** 指定節點近一小時的合計流量，每分鐘一點；歷史取自面板，最新的部分由即時資料補上 */
export const useTrafficHistory = (uuids: string[]): TrafficPoint[] => {
  const [history, setHistory] = useState<Buckets>(() => new Map());
  const [live, setLive] = useState<Buckets>(() => new Map());

  useEffect(() => {
    const service = getWsService();
    const unsubscribe = service.subscribe((data) => {
      if (data) setLive((previous) => addSample(previous, data));
    });
    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let loadedAt = 0;
    const load = async () => {
      loadedAt = Date.now();
      const records = await apiService.getTrafficHistory(1);
      if (cancelled || records.length === 0) return;
      const next: Buckets = new Map();
      records.forEach(({ uuid, time, up, down }) => {
        const minute = Math.floor(time / MINUTE);
        const bucket = next.get(minute) || new Map();
        bucket.set(uuid, [up, down, 1]);
        next.set(minute, bucket);
      });
      setHistory(next);
    };
    const refresh = () => {
      if (!document.hidden && Date.now() - loadedAt > STALE_AFTER) void load();
    };
    void load();
    const timer = setInterval(refresh, REFRESH_INTERVAL);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return useMemo(() => {
    const historyEnd = Math.max(0, ...history.keys());
    const end = Math.max(historyEnd, ...live.keys());
    if (end === 0) return [];
    return Array.from({ length: WINDOW_MINUTES }, (_, index) => {
      const minute = end - WINDOW_MINUTES + 1 + index;
      // 歷史的最後一分鐘尚未結束，改用即時資料
      const bucket =
        (minute < historyEnd ? history.get(minute) : undefined) ||
        live.get(minute) ||
        history.get(minute);
      let up: number | null = null;
      let down: number | null = null;
      uuids.forEach((uuid) => {
        const sums = bucket?.get(uuid);
        if (!sums) return;
        up = (up || 0) + sums[0] / sums[2];
        down = (down || 0) + sums[1] / sums[2];
      });
      return { time: minute * MINUTE, up, down };
    });
  }, [history, live, uuids]);
};
