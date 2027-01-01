import {
  useState,
  useEffect,
  useCallback,
  useRef,
  createContext,
  useContext,
  type ReactNode,
} from "react";
import { apiService } from "../services/api";
import type { HistoryQueryRange } from "../services/api";
import type { NodeData } from "../types/node";

/** 背景同步節點清單的間隔 */
const SYNC_INTERVAL = 60_000;

const nodeSignature = (node: NodeData) =>
  JSON.stringify({ ...node, updated_at: undefined });

const sortByWeight = (nodes: NodeData[]) =>
  [...nodes].sort((a, b) => a.weight - b.weight);

/** 沿用沒有變動的節點物件；完全相同時回傳原本的清單，避免多餘的重繪 */
const mergeNodes = (current: NodeData[], next: NodeData[]) => {
  const known = new Map(current.map((node) => [node.uuid, node]));
  const merged = next.map((node) => {
    const old = known.get(node.uuid);
    return old && nodeSignature(old) === nodeSignature(node) ? old : node;
  });
  return merged.length === current.length &&
    merged.every((node, index) => node === current[index])
    ? current
    : merged;
};

// The core logic from the original useNodeData.ts, now kept internal to this file.
function useNodesInternal() {
  const [staticNodes, setStaticNodes] = useState<NodeData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNodes = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const nodeData = await apiService.getNodes();
      setStaticNodes(sortByWeight(nodeData));
    } catch (err) {
      setError(err instanceof Error ? err.message : "取得節點資料失敗");
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshNodes = useCallback(async () => {
    await fetchNodes();
  }, [fetchNodes]);

  useEffect(() => {
    fetchNodes();
  }, [fetchNodes]);

  const syncState = useRef({ running: false, again: false });

  /** 在背景更新節點清單，不顯示載入畫面；取得失敗時保留原本的清單 */
  const syncNodes = useCallback(async () => {
    const state = syncState.current;
    if (state.running) {
      state.again = true;
      return;
    }
    state.running = true;
    try {
      do {
        state.again = false;
        const nodeData = await apiService.getNodes();
        // 取得失敗時 getNodes 會回傳空陣列
        if (nodeData.length > 0) {
          const next = sortByWeight(nodeData);
          setStaticNodes((current) => mergeNodes(current, next));
          setError(null);
        }
      } while (state.again);
    } catch (err) {
      console.error("Failed to sync nodes:", err);
    } finally {
      state.running = false;
    }
  }, []);

  useEffect(() => {
    const sync = () => {
      if (!document.hidden) void syncNodes();
    };
    const timer = setInterval(sync, SYNC_INTERVAL);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [syncNodes]);

  const getNodeDetails = useCallback(async (uuid: string) => {
    try {
      const recentStats = await apiService.getNodeRecentStats(uuid);
      return { recentStats };
    } catch (err) {
      console.error("Failed to fetch node recent stats:", err);
      return null;
    }
  }, []);

  const getLoadHistory = useCallback(
    async (
      uuid: string,
      hours: number = 24,
      range?: HistoryQueryRange | null
    ) => {
      try {
        const loadHistory = await apiService.getLoadHistory(uuid, hours, range);
        return loadHistory;
      } catch (err) {
        console.error("Failed to fetch load history:", err);
        return null;
      }
    },
    []
  );

  const getPingHistory = useCallback(
    async (
      uuid: string,
      hours: number = 24,
      range?: HistoryQueryRange | null
    ) => {
      try {
        const pingHistory = await apiService.getPingHistory(uuid, hours, range);
        return pingHistory;
      } catch (err) {
        console.error("Failed to fetch ping history:", err);
        return null;
      }
    },
    []
  );

  const getRecentLoadHistory = useCallback(async (uuid: string) => {
    try {
      const recentStats = await apiService.getRecentLoadHistory(uuid);
      if (!recentStats) return null;

      return { count: recentStats.length, records: recentStats };
    } catch (err) {
      console.error("Failed to fetch recent load history:", err);
      return null;
    }
  }, []);

  const getNodesByGroup = useCallback(
    (group: string) => {
      return staticNodes.filter((node) => node.group === group);
    },
    [staticNodes]
  );

  const getGroups = useCallback(() => {
    const groupsSet = new Set<string>();
    staticNodes.forEach((node) => {
      if (node.group) {
        node.group.split(";").forEach((g) => {
          const trimmedGroup = g.trim();
          if (trimmedGroup) {
            groupsSet.add(trimmedGroup);
          }
        });
      }
    });
    return Array.from(groupsSet);
  }, [staticNodes]);

  return {
    nodes: staticNodes,
    loading,
    error,
    refreshNodes,
    syncNodes,
    getNodeDetails,
    getLoadHistory,
    getPingHistory,
    getRecentLoadHistory,
    getNodesByGroup,
    getGroups,
  };
}

export type NodeDataContextType = ReturnType<typeof useNodesInternal>;

const NodeDataContext = createContext<NodeDataContextType | null>(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useNodeData = () => {
  const context = useContext(NodeDataContext);
  if (!context) {
    throw new Error("useNodeData must be used within a NodeDataProvider");
  }
  return context;
};

interface NodeDataProviderProps {
  children: ReactNode;
}

export const NodeDataProvider = ({ children }: NodeDataProviderProps) => {
  const nodeData = useNodesInternal();
  return (
    <NodeDataContext.Provider value={nodeData}>
      {children}
    </NodeDataContext.Provider>
  );
};
