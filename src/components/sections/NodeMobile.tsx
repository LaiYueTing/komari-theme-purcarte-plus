import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { FinancePriceTag } from "@/components/enhanced/FinancePriceTag";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Tag } from "@/components/ui/tag";
import { useNodeCommons } from "@/hooks/useNodeCommons";
import type { NodeData } from "@/types/node";
import {
  cn,
  formatBytes,
  formatLastSeen,
  formatTrafficLimit,
  formatUptime,
  getOSImage,
} from "@/utils";
import Flag from "./Flag";
import { NodePing } from "./NodePing";
import "./nodeMobile.css";

/** 手機版的主機卡片：點標題列進入詳細頁 */
export const NodeMobile = ({
  node,
  enableSwap,
}: {
  node: NodeData;
  enableSwap: boolean;
}) => {
  const [priceTagElement, setPriceTagElement] = useState<HTMLElement | null>(null);
  const {
    stats,
    isOnline,
    isConfirmedOffline,
    tagList,
    priceTagIndex,
    cpuUsage,
    memUsage,
    swapUsage,
    diskUsage,
    load,
    expired_at,
    trafficPercentage,
    trafficLimitEnabled,
    trafficLimitInfinite,
  } = useNodeCommons(node);
  const { gridExpiredAtDisplay, gridUptimeDisplay, enableFinanceWidget, enableCardPing } =
    useAppConfig();
  const { t } = useLocale();

  const none = t("node.notAvailable");
  const usage = (used: number | undefined, total: number) =>
    total > 0
      ? `${stats && used !== undefined ? formatBytes(used) : none} / ${formatBytes(total)}`
      : none;
  const flow = (up: number | undefined, down: number | undefined, perSecond?: boolean) =>
    [
      [t("node.uploadPrefix"), up],
      [t("node.downloadPrefix"), down],
    ].map(([prefix, value]) => (
      <span key={prefix}>
        {prefix} {typeof value === "number" ? formatBytes(value, perSecond) : none}
      </span>
    ));

  const meters = [
    {
      name: t("node.cpu"),
      value: cpuUsage,
      detail: `${node.cpu_cores} ${t("node.cores")}`,
    },
    { name: t("node.mem"), value: memUsage, detail: usage(stats?.ram, node.mem_total) },
    ...(enableSwap
      ? [
          {
            name: t("node.swap"),
            value: swapUsage,
            detail:
              node.swap_total > 0
                ? usage(stats?.swap, node.swap_total)
                : t("node.notEnabled"),
          },
        ]
      : []),
    { name: t("node.disk"), value: diskUsage, detail: usage(stats?.disk, node.disk_total) },
  ];

  const trafficLimit =
    trafficLimitEnabled &&
    [
      !trafficLimitInfinite && `${trafficPercentage.toFixed(0)}%`,
      formatTrafficLimit(node.traffic_limit, node.traffic_limit_type, t),
    ]
      .filter(Boolean)
      .join(" · ");

  const showExpiry =
    gridExpiredAtDisplay === "show" ||
    (gridExpiredAtDisplay === "hideUnset" && expired_at !== t("node.notSet"));
  const lastSeen = !isOnline && stats?.time;
  const showUptime = gridUptimeDisplay !== "hideAll" && (lastSeen || (isOnline && stats));

  return (
    <Card
      data-card-type="mobile"
      className={cn(
        "node-mobile",
        isConfirmedOffline &&
          "striped-bg-red-translucent-diagonal ring-2 ring-red-500/50"
      )}>
      <Link to={`/instance/${node.uuid}`} className="node-mobile-head">
        <Flag flag={node.region} />
        <img src={getOSImage(node.os)} alt={node.os} loading="lazy" />
        <h3>{node.name}</h3>
        <span className="node-mobile-status" data-online={isOnline}>
          {isConfirmedOffline ? t("node.offline") : t("node.online")}
        </span>
        <ChevronRight aria-hidden="true" />
      </Link>

      {tagList.length > 0 && (
        <div className="node-mobile-tags">
          <Tag
            tags={tagList}
            getTagInteraction={({ index }) =>
              enableFinanceWidget && index === priceTagIndex
                ? { ref: setPriceTagElement, className: "cursor-pointer" }
                : undefined
            }
          />
          <FinancePriceTag node={node} triggerElement={priceTagElement} />
        </div>
      )}

      <div className="node-mobile-meters">
        {meters.map(({ name, value, detail }) => (
          <div key={name}>
            <p>
              {name}
              <b>{value.toFixed(0)}%</b>
            </p>
            <ProgressBar value={value} h="h-1.5" />
            <small>{detail}</small>
          </div>
        ))}
      </div>

      <dl className="node-mobile-facts">
        <div>
          <dt>{t("node.network")}</dt>
          <dd>{flow(stats?.net_out, stats?.net_in, true)}</dd>
        </div>
        <div>
          <dt>
            {t("node.traffic")}
            {trafficLimit && <small>{trafficLimit}</small>}
          </dt>
          <dd>{flow(stats?.net_total_up, stats?.net_total_down)}</dd>
        </div>
        <div>
          <dt>{t("node.load")}</dt>
          <dd>{load}</dd>
        </div>
        {(showUptime || showExpiry) && (
          <div>
            <dt>
              {showUptime && (
                <>
                  {t(lastSeen ? "node.lastSeen" : "node.uptime")}{" "}
                  <span>
                    {lastSeen
                      ? formatLastSeen(lastSeen, t)
                      : formatUptime(stats.uptime, t)}
                  </span>
                </>
              )}
            </dt>
            {showExpiry && (
              <dd>
                {t("node.expiredAt")} {expired_at}
              </dd>
            )}
          </div>
        )}
      </dl>

      {enableCardPing && (
        <NodePing uuid={node.uuid} ping={stats?.ping} isOnline={isOnline} />
      )}
    </Card>
  );
};
