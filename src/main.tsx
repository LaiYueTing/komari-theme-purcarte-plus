import { StrictMode, useEffect, useRef, useState, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter as Router,
  Routes,
  Route,
} from "react-router-dom";
import "./index.css";
import "@radix-ui/themes/styles.css";
import "@/i18n/config";
import { Theme } from "@radix-ui/themes";
import { PageScroll } from "@/components/PageScroll";
import { Header } from "@/components/sections/Header";
import { ConfigProvider, useAppConfig } from "@/config";
import { DynamicContent } from "@/components/DynamicContent";
import { useThemeManager, useTheme } from "@/hooks/useTheme";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { NodeDataProvider } from "@/contexts/NodeDataContext";
import { LiveDataProvider } from "@/contexts/LiveDataContext";
import Footer from "@/components/sections/Footer";
import Loading from "./components/loading";
import type { StatsBarProps } from "./components/sections/StatsBar";
import { useNodeListCommons } from "@/hooks/useNodeCommons";
import SettingsPanel from "./components/settings/SettingsPanel";
import { useIsMobile } from "./hooks/useMobile";
import type { SiteStatus } from "./config/default";
import { Toaster } from "@/components/ui/sonner";
import {
  EnhancedFeatures,
  EnhancedFeaturesPrivate,
} from "@/components/enhanced/EnhancedFeatures";
import { useAdvancedSearch } from "@/hooks/useAdvancedSearch";
import { AdvancedSearchModal } from "@/components/enhanced/AdvancedSearchModal";
import type { AdvancedSearchState } from "@/types/advancedSearch";
const HomePage = lazy(() => import("@/pages/Home"));
const InstancePage = lazy(() => import("@/pages/instance"));
const PingOverviewPage = lazy(() => import("@/pages/PingOverview"));
const NotFoundPage = lazy(() => import("@/pages/NotFound"));
const PrivatePage = lazy(() => import("@/pages/Private"));

/** 手機版的頁尾一律跟隨內容，不佔用畫面 */
const useFooterStyle = () => {
  const { selectedFooterStyle } = useAppConfig();
  const isMobile = useIsMobile();
  return isMobile && selectedFooterStyle !== "hidden"
    ? "followContent"
    : selectedFooterStyle;
};

const PageLayout = ({
  rememberAs,
  headerHeight,
  footerHeight,
  isSettingsOpen,
  children,
}: {
  rememberAs?: string;
  headerHeight: number;
  footerHeight: number;
  isSettingsOpen: boolean;
  children: React.ReactNode;
}) => {
  const { selectedHeaderStyle } = useAppConfig();
  const footerStyle = useFooterStyle();
  return (
    <PageScroll rememberAs={rememberAs}>
      <div className="flex flex-col min-h-screen max-md:min-h-[calc(100dvh-3.5rem)]">
        <main
          className="w-(--main-width) max-w-screen-2xl h-full mx-auto flex-1"
          style={{
            paddingTop: selectedHeaderStyle === "levitation" ? headerHeight : 0,
            paddingBottom: footerStyle === "levitation" ? footerHeight : 0,
          }}>
          {children}
        </main>
        {footerStyle === "followContent" && (
          <Footer isSettingsOpen={isSettingsOpen} ref={null} />
        )}
      </div>
    </PageScroll>
  );
};

const AppRoutes = ({
  searchTerm,
  setSearchTerm,
  isSettingsOpen,
  setIsSettingsOpen,
  headerRef,
  headerHeight,
  footerHeight,
  advancedSearchState,
  enableAdvancedSearch,
  isAdvancedSearchActive,
  onOpenAdvancedSearch,
  onClearAdvancedSearch,
}: {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (isOpen: boolean) => void;
  headerRef: React.RefObject<HTMLElement | null>;
  headerHeight: number;
  footerHeight: number;
  advancedSearchState: AdvancedSearchState | null;
  enableAdvancedSearch: boolean;
  isAdvancedSearchActive: boolean;
  onOpenAdvancedSearch: () => void;
  onClearAdvancedSearch: () => void;
}) => {
  const {
    loading,
    groups,
    filteredNodes,
    stats,
    selectedGroup,
    setSelectedGroup,
    handleSort,
    sortKey,
    sortOrder,
  } = useNodeListCommons(searchTerm, advancedSearchState);
  const { statusCardsVisibility, setStatusCardsVisibility } = useTheme();
  const { enableGroupedBar, enablePingOverview } = useAppConfig();
  const footerStyle = useFooterStyle();
  const layoutProps = { headerHeight, footerHeight, isSettingsOpen };

  const statsBarProps: StatsBarProps = {
    displayOptions: statusCardsVisibility,
    setDisplayOptions: setStatusCardsVisibility,
    stats,
    loading,
    financeNodes: filteredNodes,
    enableGroupedBar,
    groups,
    selectedGroup,
    onSelectGroup: setSelectedGroup,
    onSort: handleSort,
  };

  return (
    <>
      <Header
        ref={headerRef}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        setIsSettingsOpen={setIsSettingsOpen}
        isSettingsOpen={isSettingsOpen}
        enableAdvancedSearch={enableAdvancedSearch}
        isAdvancedSearchActive={isAdvancedSearchActive}
        onOpenAdvancedSearch={onOpenAdvancedSearch}
        {...statsBarProps}
      />
      <div className="flex-1 min-h-0">
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route
              path="/"
              element={
                <PageLayout {...layoutProps} rememberAs="home">
                  <HomePage
                    searchTerm={searchTerm}
                    setSearchTerm={setSearchTerm}
                    filteredNodes={filteredNodes}
                    selectedGroup={selectedGroup}
                    setSelectedGroup={setSelectedGroup}
                    stats={stats}
                    groups={groups}
                    handleSort={handleSort}
                    sortKey={sortKey}
                    sortOrder={sortOrder}
                    isAdvancedSearchActive={isAdvancedSearchActive}
                    onClearAdvancedSearch={onClearAdvancedSearch}
                  />
                </PageLayout>
              }
            />
            <Route
              path="/instance/:uuid"
              element={
                <PageLayout {...layoutProps}>
                  <InstancePage />
                </PageLayout>
              }
            />
            {enablePingOverview && (
            <Route
              path="/ping-overview"
              element={
                <PageLayout {...layoutProps}>
                  <PingOverviewPage />
                </PageLayout>
              }
            />
            )}
            <Route
              path="*"
              element={
                <div className="flex flex-col min-h-screen">
                  <main className="w-(--main-width) max-w-screen-2xl h-full mx-auto flex-1">
                    <NotFoundPage />
                  </main>
                  {footerStyle === "followContent" && (
                    <Footer isSettingsOpen={isSettingsOpen} ref={null} />
                  )}
                </div>
              }
            />
          </Routes>
        </Suspense>
      </div>
    </>
  );
};

export const AppContent = () => {
  const { siteStatus, mainWidth, enableAdvancedSearch } = useAppConfig();
  const footerStyle = useFooterStyle();
  const { appearance, color } = useTheme();
  const [searchTerm, setSearchTerm] = useState("");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const isMobile = useIsMobile();
  const footerRef = useRef<HTMLElement | null>(null);
  const [footerHeight, setFooterHeight] = useState(0);
  const headerRef = useRef<HTMLElement | null>(null);
  const [headerHeight, setHeaderHeight] = useState(0);

  // 進階搜尋 hook（必須無條件呼叫，遵循 React hooks 規則）
  const advancedSearch = useAdvancedSearch();
  const isAuthenticated =
    siteStatus === "authenticated" || siteStatus === "private-authenticated";

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;

    const resizeObserver = new ResizeObserver(() => {
      setHeaderHeight(header.offsetHeight);
    });

    resizeObserver.observe(header);

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  useEffect(() => {
    const footer = footerRef.current;
    if (!footer) return;

    const resizeObserver = new ResizeObserver(() => {
      const h = footer.offsetHeight;
      setFooterHeight(h);
      document.documentElement.style.setProperty("--footer-height", `${h}px`);
    });

    resizeObserver.observe(footer);

    return () => {
      resizeObserver.disconnect();
      document.documentElement.style.setProperty("--footer-height", "0px");
    };
  }, [footerStyle]);

  useEffect(() => {
    if (isMobile) {
      document.documentElement.style.setProperty(
        "--main-width",
        "calc(100vw - 24px)"
      );
    } else if (isSettingsOpen) {
      document.documentElement.style.setProperty(
        "--main-width",
        `calc(${mainWidth}vw - var(--setting-width))`
      );
    } else {
      document.documentElement.style.setProperty(
        "--main-width",
        `${mainWidth}vw`
      );
    }
  }, [isSettingsOpen, isMobile, mainWidth]);

  return (
    <Theme
      appearance={appearance}
      accentColor={color}
      scaling="110%"
      style={{ backgroundColor: "transparent" }}>
      <Toaster />
      <DynamicContent>
        <div
          className={`main-content-layer grid h-dvh max-md:h-auto transition-all duration-300 ${
            isSettingsOpen && !isMobile
              ? "grid-cols-[1fr_auto]"
              : "grid-cols-[1fr]"
          } overflow-hidden max-md:overflow-visible`}>
          <div className="flex flex-col text-sm flex-1 min-w-0 overflow-hidden max-md:overflow-visible">
            {siteStatus === "private-unauthenticated" ? (
              <>
                <Header
                  isPrivate={true}
                  setIsSettingsOpen={setIsSettingsOpen}
                />
                <Suspense fallback={<Loading />}>
                  <div className="flex flex-col min-h-screen">
                    <main className="w-(--main-width) max-w-screen-2xl h-full mx-auto flex-1">
                      <PrivatePage />
                    </main>
                    {footerStyle === "followContent" && (
                      <Footer isSettingsOpen={isSettingsOpen} ref={null} />
                    )}
                  </div>
                </Suspense>
              </>
            ) : (
              <AppRoutes
                searchTerm={searchTerm}
                setSearchTerm={setSearchTerm}
                isSettingsOpen={isSettingsOpen}
                setIsSettingsOpen={setIsSettingsOpen}
                headerRef={headerRef}
                headerHeight={headerHeight}
                footerHeight={footerHeight}
                advancedSearchState={
                  enableAdvancedSearch && advancedSearch.isSearchApplied
                    ? advancedSearch.confirmedState
                    : null
                }
                enableAdvancedSearch={enableAdvancedSearch}
                isAdvancedSearchActive={
                  enableAdvancedSearch && advancedSearch.isSearchApplied
                }
                onOpenAdvancedSearch={() => advancedSearch.setIsModalOpen(true)}
                onClearAdvancedSearch={() => advancedSearch.resetSearch()}
              />
            )}
            {footerStyle !== "followContent" &&
              footerStyle !== "hidden" && (
                <Footer ref={footerRef} isSettingsOpen={isSettingsOpen} />
              )}
          </div>
          <SettingsPanel
            isOpen={isSettingsOpen}
            onClose={() => setIsSettingsOpen(false)}
          />
        </div>
        {siteStatus === "private-unauthenticated" ? (
          <EnhancedFeaturesPrivate />
        ) : (
          <EnhancedFeatures />
        )}
        {/* 進階搜尋對話框 */}
        {enableAdvancedSearch && advancedSearch.isModalOpen && (
          <AdvancedSearchModal
            state={advancedSearch.state}
            setState={advancedSearch.setState}
            onSearch={advancedSearch.executeSearch}
            onReset={advancedSearch.resetSearch}
            onClose={() => advancedSearch.setIsModalOpen(false)}
            isAuthenticated={isAuthenticated}
            validationErrors={advancedSearch.validationErrors}
            setValidationErrors={advancedSearch.setValidationErrors}
          />
        )}
      </DynamicContent>
    </Theme>
  );
};

const AppProviders = ({
  siteStatus,
  children,
}: {
  siteStatus: SiteStatus;
  children: React.ReactNode;
}) => {
  if (siteStatus === "private-unauthenticated") {
    return <>{children}</>;
  }
  return (
    <NodeDataProvider>
      <LiveDataProvider>{children}</LiveDataProvider>
    </NodeDataProvider>
  );
};

const App = () => {
  const themeManager = useThemeManager();
  const { siteStatus } = useAppConfig();

  return (
    <ThemeProvider value={themeManager}>
      <AppProviders siteStatus={siteStatus}>
        <AppContent />
      </AppProviders>
    </ThemeProvider>
  );
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConfigProvider>
      <Router>
        <App />
      </Router>
    </ConfigProvider>
  </StrictMode>
);
