import { useMemo, type CSSProperties, type ReactNode } from "react";
import {
  Activity,
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  CircleAlert,
  CircleCheck,
  Cpu,
  HardDrive,
  HeartPulse,
  MemoryStick,
  Network,
  Router,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Flag from "@/components/sections/Flag";
import { StatHelpIcon } from "@/components/sections/StatsBar/StatChips";
import type { StatsSnapshot } from "@/components/sections/StatsBar/types";
import { resolveCountryCode } from "@/components/enhanced/emojiMap";
import { useFinanceSummary } from "@/components/enhanced/useFinanceSummary";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { useLiveData } from "@/contexts/LiveDataContext";
import { useTrafficHistory } from "@/hooks/useTrafficHistory";
import type { NodeData } from "@/types/node";
import type { RpcNodeStatus } from "@/types/rpc";
import { cn, formatBytes } from "@/utils";
import { countryName } from "@/utils/nodeLocation";
import { parsePingGroups, sortByPingGroups } from "@/utils/pingGroups";
import { formatLoss, pingLevel } from "@/utils/pingLevel";
import { TrafficChart } from "./TrafficChart";
import "./overview.css";

interface OverviewProps {
  nodes: NodeData[];
  stats: StatsSnapshot;
}

type Tone = "green" | "blue" | "violet" | "pink" | "amber" | "teal";

const OverviewCard = ({
  icon: Icon,
  tone,
  title,
  aside,
  className,
  children,
}: {
  icon: LucideIcon;
  tone: Tone;
  title: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) => (
  <section
    className={cn("overview-card purcarte-blur theme-card-style", className)}
    data-tone={tone}>
    <header>
      <span className="overview-icon">
        <Icon size={14} />
      </span>
      <h2>{title}</h2>
      {aside && <span className="overview-aside">{aside}</span>}
    </header>
    {children}
  </section>
);

const Value = ({ text }: { text: string }) => {
  const [value, unit] = text.split(" ");
  return (
    <strong className="overview-value">
      {value} {unit && <small>{unit}</small>}
    </strong>
  );
};

const Meter = ({ percent }: { percent: number }) => (
  <span className="overview-meter">
    <i style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
  </span>
);

const Ring = ({
  ratio,
  size,
  stroke,
  children,
}: {
  ratio: number;
  size: number;
  stroke: number;
  children?: ReactNode;
}) => {
  const radius = (size - stroke) / 2;
  const length = 2 * Math.PI * radius;
  const filled = length * Math.min(1, Math.max(0, ratio));
  return (
    <span
      className="overview-ring"
      style={
        { width: size, height: size, "--ring": `${stroke}px` } as CSSProperties
      }>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        {/* 線條多畫 2px，再由 CSS 遮罩修邊，避免顯示卡繪製時出現鋸齒 */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke + 2}
        />
        {filled > 0 && (
          <circle
            className="overview-ring-fill"
            cx={size / 2}
            cy={size / 2}
            r={radius}
            strokeWidth={stroke + 2}
            strokeDasharray={`${filled} ${length}`}
          />
        )}
      </svg>
      {children}
    </span>
  );
};

const percentOf = (used: number, total: number) =>
  total > 0 ? (used / total) * 100 : 0;

/** 首頁最上方的總覽卡片；統計範圍跟隨目前的分組與搜尋結果 */
export const Overview = ({ nodes, stats }: OverviewProps) => {
  const { t, i18n } = useLocale();
  const { enableFinanceWidget, cardPingGroups } = useAppConfig();
  const { liveData } = useLiveData();
  const finance = useFinanceSummary(nodes, enableFinanceWidget);

  const uuidKey = nodes.map((node) => node.uuid).sort().join(",");
  const uuids = useMemo(() => uuidKey.split(",").filter(Boolean), [uuidKey]);
  const points = useTrafficHistory(uuids);

  const totals = useMemo(() => {
    const online = nodes
      .map((node) => ({ node, status: liveData?.[node.uuid] }))
      .filter((item): item is { node: NodeData; status: RpcNodeStatus } =>
        Boolean(item.status?.online)
      );
    const sum = (pick: (item: (typeof online)[number]) => number) =>
      online.reduce((total, item) => total + (pick(item) || 0), 0);
    return {
      cpu: online.length ? sum(({ status }) => status.cpu) / online.length : 0,
      memory: sum(({ status }) => status.ram),
      memoryTotal: sum(({ node }) => node.mem_total),
      disk: sum(({ status }) => status.disk),
      diskTotal: sum(({ node }) => node.disk_total),
      tcp: sum(({ status }) => status.connections),
      udp: sum(({ status }) => status.connections_udp),
      processes: sum(({ status }) => status.process),
      offline: nodes.filter((node) => !liveData?.[node.uuid]?.online),
      statuses: online.map(({ status }) => status),
    };
  }, [nodes, liveData]);

  const regions = useMemo(() => {
    const counts = new Map<string, number>();
    nodes.forEach((node) => {
      const code = resolveCountryCode(node.region);
      if (code) counts.set(code, (counts.get(code) || 0) + 1);
    });
    return [...counts].sort((a, b) => b[1] - a[1]);
  }, [nodes]);

  // 每條線路取各主機的平均；全部逾時的主機只計入丟包，不計入延遲
  const lines = useMemo(() => {
    const groups = new Map<
      string,
      { name: string; latency: number[]; loss: number[] }
    >();
    totals.statuses.forEach((status) => {
      Object.entries(status.ping || {}).forEach(([id, stat]) => {
        const group = groups.get(id) || { name: stat.name, latency: [], loss: [] };
        if (stat.latest >= 0) group.latency.push(stat.avg);
        group.loss.push(stat.loss);
        groups.set(id, group);
      });
    });
    const average = (values: number[]) =>
      values.reduce((total, value) => total + value, 0) / values.length;
    const averages = [...groups]
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([id, group]) => ({
        id,
        name: group.name,
        latency: group.latency.length ? average(group.latency) : -1,
        loss: average(group.loss),
      }));
    return sortByPingGroups(averages, parsePingGroups(cardPingGroups));
  }, [totals, cardPingGroups]);

  const peak = points.reduce(
    (max, point) => ({
      up: Math.max(max.up, point.up || 0),
      down: Math.max(max.down, point.down || 0),
    }),
    { up: stats.currentSpeedUp, down: stats.currentSpeedDown }
  );

  const cores = nodes.reduce((total, node) => total + (node.cpu_cores || 0), 0);
  const ready = liveData !== null;
  const offlineCount = totals.offline.length;
  const health = !ready ? "pending" : offlineCount > 0 ? "warning" : "good";
  const traffic = stats.totalTrafficUp + stats.totalTrafficDown;
  const memoryPercent = percentOf(totals.memory, totals.memoryTotal);
  const diskPercent = percentOf(totals.disk, totals.diskTotal);
  const money = (value: number) =>
    `${finance.symbol} ${value.toLocaleString(undefined, {
      maximumFractionDigits: 0,
    })}`;
  const bytes = (value: number) => formatBytes(value, false, 1);

  return (
    <div className="overview" data-finance={enableFinanceWidget || undefined}>
      <OverviewCard
        icon={HeartPulse}
        tone={health === "warning" ? "amber" : "green"}
        title={t("enhanced.overview.health")}
        className="overview-health">
        <div className="overview-health-body">
          <Ring
            ratio={stats.totalCount ? stats.onlineCount / stats.totalCount : 0}
            size={104}
            stroke={10}>
            <span className="overview-ring-text">
              <b>
                {ready ? stats.onlineCount : "–"}{" "}
                <small>/ {stats.totalCount}</small>
              </b>
              {t("enhanced.overview.online")}
            </span>
          </Ring>
          <span
            className="overview-state"
            data-state={health}
            title={totals.offline.map((node) => node.name).join("\n") || undefined}>
            {health === "good" && <CircleCheck size={13} />}
            {health === "warning" && <CircleAlert size={13} />}
            {health === "pending"
              ? t("enhanced.overview.loading")
              : health === "good"
              ? t("enhanced.overview.allGood")
              : t("enhanced.overview.offlineCount", { count: offlineCount })}
          </span>
        </div>
        <dl className="overview-facts">
          <div>
            <dt>{t("enhanced.overview.servers")}</dt>
            <dd>{stats.totalCount}</dd>
          </div>
          <div>
            <dt>{t("enhanced.overview.regions")}</dt>
            <dd>{regions.length}</dd>
          </div>
          <div>
            <dt>{t("enhanced.overview.cores")}</dt>
            <dd>{cores}</dd>
          </div>
        </dl>
      </OverviewCard>

      <OverviewCard
        icon={Activity}
        tone="teal"
        title={t("enhanced.overview.liveTraffic")}
        aside={t("enhanced.overview.lastHour")}
        className="overview-traffic">
        <div className="overview-speeds">
          <span>
            <em data-series="up">
              <ArrowUp size={12} />
              {t("enhanced.overview.upload")}
            </em>
            <Value text={formatBytes(stats.currentSpeedUp, true)} />
          </span>
          <span>
            <em data-series="down">
              <ArrowDown size={12} />
              {t("enhanced.overview.download")}
            </em>
            <Value text={formatBytes(stats.currentSpeedDown, true)} />
          </span>
          <span className="overview-peak">
            {t("enhanced.overview.peak")}
            <span>
              <ArrowUp size={11} />
              {formatBytes(peak.up, true, 1)}
            </span>
            <span>
              <ArrowDown size={11} />
              {formatBytes(peak.down, true, 1)}
            </span>
          </span>
        </div>
        <TrafficChart points={points} />
      </OverviewCard>

      <OverviewCard
        icon={Router}
        tone="blue"
        title={t("enhanced.overview.lines")}
        aside={t("enhanced.overview.lastHour")}
        className="overview-lines">
        <ul className="overview-regions">
          {regions.map(([code, count]) => (
            <li key={code} title={countryName(code, i18n.language)}>
              <Flag flag={code} size="4" />
              {count}
            </li>
          ))}
        </ul>
        <ul className="overview-line-list" title={t("enhanced.overview.linesHint")}>
          {lines.map((line) => (
            <li key={line.id} data-level={pingLevel(line.latency, line.loss)}>
              <i />
              <span className="truncate">{line.name}</span>
              <b>
                {line.latency < 0
                  ? t("node.pingTimeout")
                  : `${line.latency.toFixed(0)} ms`}
              </b>
              <span
                className="overview-loss"
                data-level={pingLevel(0, line.loss)}>
                <span>{t("node.pingLoss")}</span> {formatLoss(line.loss)}
              </span>
            </li>
          ))}
        </ul>
      </OverviewCard>

      <OverviewCard icon={Cpu} tone="violet" title={t("enhanced.overview.cpu")}>
        <div className="overview-main">
          <Value text={`${totals.cpu.toFixed(1)} %`} />
          <Ring ratio={totals.cpu / 100} size={30} stroke={5} />
        </div>
        <footer>
          <span>
            {cores} {t("enhanced.overview.cores")}
          </span>
        </footer>
      </OverviewCard>

      <OverviewCard
        icon={MemoryStick}
        tone="pink"
        title={t("enhanced.overview.memory")}>
        <Value text={`${memoryPercent.toFixed(1)} %`} />
        <Meter percent={memoryPercent} />
        <footer>
          <span>
            {bytes(totals.memory)} / {bytes(totals.memoryTotal)}
          </span>
        </footer>
      </OverviewCard>

      <OverviewCard
        icon={HardDrive}
        tone="amber"
        title={t("enhanced.overview.disk")}>
        <Value text={`${diskPercent.toFixed(1)} %`} />
        <Meter percent={diskPercent} />
        <footer>
          <span>
            {bytes(totals.disk)} / {bytes(totals.diskTotal)}
          </span>
        </footer>
      </OverviewCard>

      <OverviewCard
        icon={ArrowDownUp}
        tone="blue"
        title={t("enhanced.overview.traffic")}>
        <Value text={formatBytes(traffic)} />
        <span className="overview-split">
          <i style={{ flexGrow: stats.totalTrafficUp || 1 }} />
          <i style={{ flexGrow: stats.totalTrafficDown || 1 }} />
        </span>
        <footer>
          <span>↑ {bytes(stats.totalTrafficUp)}</span>
          <span>↓ {bytes(stats.totalTrafficDown)}</span>
        </footer>
      </OverviewCard>

      <OverviewCard
        icon={Network}
        tone="teal"
        title={t("enhanced.overview.connections")}>
        <Value text={(totals.tcp + totals.udp).toLocaleString()} />
        <dl className="overview-facts">
          <div>
            <dt>TCP</dt>
            <dd>{totals.tcp.toLocaleString()}</dd>
          </div>
          <div>
            <dt>UDP</dt>
            <dd>{totals.udp.toLocaleString()}</dd>
          </div>
          <div>
            <dt>{t("enhanced.overview.processes")}</dt>
            <dd>{totals.processes.toLocaleString()}</dd>
          </div>
        </dl>
      </OverviewCard>

      {enableFinanceWidget && (
        <OverviewCard
          icon={Wallet}
          tone="green"
          title={t("enhanced.overview.assets")}
          aside={
            finance.specialCases.length > 0 && (
              <StatHelpIcon helpText={finance.specialCases.join("\n")} />
            )
          }>
          <strong className="overview-value">
            <small>{finance.symbol}</small>{" "}
            {finance.totalRemainingValue.toLocaleString(undefined, {
              maximumFractionDigits: 0,
            })}
          </strong>
          <dl className="overview-facts">
            <div>
              <dt>{t("enhanced.overview.total")}</dt>
              <dd>{money(finance.totalPrice)}</dd>
            </div>
            <div>
              <dt>{t("enhanced.overview.monthly")}</dt>
              <dd>{money(finance.monthlyExpense)}</dd>
            </div>
          </dl>
        </OverviewCard>
      )}
    </div>
  );
};
