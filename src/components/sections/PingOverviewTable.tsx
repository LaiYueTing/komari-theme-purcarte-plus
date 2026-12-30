import { memo, useMemo } from "react";
import Tips from "@/components/ui/tips";
import { useLocale } from "@/config/hooks";
import { formatLoss, pingLevel } from "@/utils/pingLevel";
import "./nodePing.css";
import "./pingOverviewTable.css";

export interface PingTableStat {
  key: string;
  name: string;
  uuid: string;
  taskName: string;
  value: number | null;
  loss: number;
  color: string;
}

interface PingOverviewTableProps {
  servers: { uuid: string; name: string }[];
  monitors: string[];
  stats: PingTableStat[];
  isVisible: (stat: PingTableStat) => boolean;
  onToggle: (stat: PingTableStat) => void;
}

/** 每列一台伺服器、每欄一個監測；點格子可在圖表上顯示或隱藏該線條 */
export const PingOverviewTable = memo(
  ({ servers, monitors, stats, isVisible, onToggle }: PingOverviewTableProps) => {
    const { t } = useLocale();
    const cells = useMemo(() => {
      const map = new Map<string, PingTableStat[]>();
      for (const stat of stats) {
        const id = `${stat.uuid}|${stat.taskName}`;
        map.set(id, [...(map.get(id) ?? []), stat]);
      }
      return map;
    }, [stats]);

    const renderStat = (stat: PingTableStat) => {
      const down = stat.value === null && stat.loss >= 100;
      const level =
        stat.value === null && !down ? "none" : pingLevel(stat.value ?? -1, stat.loss);
      return (
        <button
          key={stat.key}
          type="button"
          title={stat.name}
          aria-pressed={isVisible(stat)}
          data-level={level}
          style={{ "--line": stat.color } as React.CSSProperties}
          onClick={() => onToggle(stat)}>
          <i />
          <b>
            {down
              ? t("node.pingTimeout")
              : stat.value === null
              ? t("node.notAvailable")
              : `${stat.value.toFixed(0)} ms`}
          </b>
          {!down && stat.loss > 0 && <small>{formatLoss(stat.loss)}</small>}
        </button>
      );
    };

    return (
      <div className="ping-table">
        <table>
          <thead>
            <tr>
              <th>
                <span>
                  {t("pingOverview.serverNodes")}
                  <Tips>
                    <span
                      dangerouslySetInnerHTML={{
                        __html: t("chart.packetLossCalculationWarning"),
                      }}
                    />
                  </Tips>
                </span>
              </th>
              {monitors.map((name) => (
                <th key={name}>{name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {servers.map(({ uuid, name }) => (
              <tr key={uuid}>
                <th scope="row">{name}</th>
                {monitors.map((monitor) => (
                  <td key={monitor}>
                    {cells.get(`${uuid}|${monitor}`)?.map(renderStat) ?? "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
);
PingOverviewTable.displayName = "PingOverviewTable";
