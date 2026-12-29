import { Button } from "@/components/ui/button";
import { StatsBar } from "@/components/sections/StatsBar";
import { SortToggleMenu } from "@/components/sections/StatsBar/SortToggleMenu";
import type { SortKey } from "@/components/sections/StatsBar/types";
import { NodeGridContainer } from "@/components/sections/NodeGrid";
import { NodeCompactContainer } from "@/components/sections/NodeCompact";
import { NodeTable } from "@/components/sections/NodeTable";
import Loading from "@/components/loading";
import type { NodeData } from "@/types/node";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useAppConfig } from "@/config";
import { useTheme } from "@/hooks/useTheme";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useIsMobile } from "@/hooks/useMobile";
import { useLocale } from "@/config/hooks";
import { cn } from "@/utils";
import { WorldMap } from "@/components/enhanced/WorldMap";
import { HomeToolbar } from "@/components/enhanced/overview/HomeToolbar";
import { Overview } from "@/components/enhanced/overview/Overview";
import { SectionCollapse } from "@/components/ui/section-collapse";
import { useSectionOpen } from "@/hooks/useSectionOpen";
import { ALL_GROUP } from "@/hooks/useNodeCommons";

interface HomePageProps {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  filteredNodes: (NodeData & { stats?: any })[];
  selectedGroup: string;
  setSelectedGroup: (group: string) => void;
  stats: any;
  groups: string[];
  handleSort: (key: any) => void;
  sortKey: SortKey;
  sortOrder: "asc" | "desc";
  isAdvancedSearchActive?: boolean;
  onClearAdvancedSearch?: () => void;
}

const HomePage: React.FC<HomePageProps> = ({
  searchTerm,
  setSearchTerm,
  filteredNodes,
  selectedGroup,
  setSelectedGroup,
  stats,
  groups,
  handleSort,
  sortKey,
  sortOrder,
  isAdvancedSearchActive,
  onClearAdvancedSearch,
}) => {
  const { viewMode, statusCardsVisibility, setStatusCardsVisibility } =
    useTheme();
  const { loading, error, refreshNodes } = useNodeData();
  const {
    enableGroupedBar,
    enableStatsBar,
    enableOverview,
    enableWorldMap,
    enableSortControl,
    enableSwap,
    enableListItemProgressBar,
    selectTrafficProgressStyle,
    isShowStatsInHeader,
    mergeGroupsWithStats,
  } = useAppConfig();
  const { t } = useLocale();

  const isMobile = useIsMobile();

  const [overviewOpen, toggleOverview] = useSectionOpen("overviewCollapsed");
  // 地圖較高，預設收合，避免節點被擠出第一個畫面
  const [mapOpen, toggleMap] = useSectionOpen("worldMapCollapsed", false);

  // 總覽展開時已包含狀態列的所有數據，收起後才換回狀態列
  const showOverview = enableOverview && overviewOpen;
  const hasStatsBar = enableStatsBar && (!isShowStatsInHeader || isMobile);
  const showStatsBar = hasStatsBar && !showOverview;
  const overviewReplacesStats = hasStatsBar && showOverview;

  const hasSearchTerm = searchTerm.trim().length > 0;

  if (loading) {
    return <Loading text={t("homePage.loadingData")} />;
  }

  const renderContent = () => {
    if (viewMode === "grid") {
      return (
        <NodeGridContainer
          nodes={filteredNodes}
          enableSwap={enableSwap}
          selectTrafficProgressStyle={selectTrafficProgressStyle}
        />
      );
    }
    if (viewMode === "compact") {
      return <NodeCompactContainer nodes={filteredNodes} />;
    }
    if (viewMode === "table") {
      return (
        <NodeTable
          nodes={filteredNodes}
          enableSwap={enableSwap}
          enableListItemProgressBar={enableListItemProgressBar}
          selectTrafficProgressStyle={selectTrafficProgressStyle}
        />
      );
    }
    return null;
  };

  return (
    <div className="fade-in my-4">
      <div className="home-top">
        {(enableOverview || enableWorldMap) && (
          <div className="home-panel">
            <HomeToolbar
              overview={
                enableOverview
                  ? { open: overviewOpen, onToggle: toggleOverview }
                  : undefined
              }
              map={
                enableWorldMap ? { open: mapOpen, onToggle: toggleMap } : undefined
              }
              showClock={!showStatsBar}>
              {enableSortControl && overviewReplacesStats && (
                <SortToggleMenu
                  onSort={handleSort}
                  sortKey={sortKey}
                  sortDirection={sortOrder}
                />
              )}
            </HomeToolbar>
          </div>
        )}

        {enableOverview && (
          <SectionCollapse open={overviewOpen}>
            <Overview nodes={filteredNodes} stats={stats} />
          </SectionCollapse>
        )}

        {showStatsBar && (
          <div className="home-panel">
            <StatsBar
              displayOptions={statusCardsVisibility}
              setDisplayOptions={setStatusCardsVisibility}
              stats={stats}
              loading={loading}
              financeNodes={filteredNodes}
              isShowStatsInHeader={isShowStatsInHeader}
              enableGroupedBar={enableGroupedBar}
              groups={groups}
              selectedGroup={selectedGroup}
              onSelectGroup={setSelectedGroup}
              onSort={handleSort}
              sortKey={sortKey}
              sortDirection={sortOrder}
            />
          </div>
        )}

        {enableWorldMap && (
          <SectionCollapse open={mapOpen}>
            <WorldMap onHide={toggleMap} />
          </SectionCollapse>
        )}

        {enableGroupedBar && (!mergeGroupsWithStats || overviewReplacesStats) && (
          <div className="home-panel">
            <div className="flex purcarte-blur theme-card-style overflow-auto whitespace-nowrap overflow-x-auto items-center min-w-[300px] max-md:min-w-0 text-primary space-x-4 max-md:space-x-1 px-4 max-md:px-1 max-md:py-1">
              <span className="max-md:hidden">{t("group.name")}</span>
              {groups?.map((group: string) => (
                <Button
                  key={group}
                  variant={selectedGroup === group ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setSelectedGroup?.(group)}>
                  {group === ALL_GROUP ? t("group.all") : group}
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className={cn("space-y-4", viewMode === "table" && "-mx-2 -mb-2")}>
        {filteredNodes.length > 0 ? (
          renderContent()
        ) : (
          <div className="flex flex-grow items-center justify-center">
            <Card className="w-full max-w-md">
              <CardHeader>
                <CardTitle className="text-2xl font-bold">
                  {isAdvancedSearchActive || hasSearchTerm
                    ? t("search.notFound")
                    : error
                    ? t("homePage.errorFetchingNodes")
                    : t("homePage.noNodes")}
                </CardTitle>
                <CardDescription>
                  {isAdvancedSearchActive || hasSearchTerm
                    ? t("search.tryChangingFilters")
                    : error
                    ? t("homePage.retryFetchingNodes")
                    : t("homePage.addNodesInAdmin")}
                </CardDescription>
              </CardHeader>
              <CardFooter>
                {isAdvancedSearchActive && onClearAdvancedSearch ? (
                  <Button onClick={onClearAdvancedSearch} className="w-full">
                    {t("advancedSearch.clearAdvancedSearch")}
                  </Button>
                ) : hasSearchTerm ? (
                  <Button onClick={() => setSearchTerm("")} className="w-full">
                    {t("search.clear")}
                  </Button>
                ) : error ? (
                  <Button
                    onClick={() => void refreshNodes()}
                    className="w-full">
                    {t("search.retry")}
                  </Button>
                ) : (
                  <Button
                    onClick={() =>
                      window.open("/admin", "_blank", "noopener,noreferrer")
                    }
                    className="w-full">
                    {t("homePage.addNode")}
                  </Button>
                )}
              </CardFooter>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default HomePage;
