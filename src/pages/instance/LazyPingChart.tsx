import { lazy, Suspense, type ComponentProps } from "react";

const PingChart = lazy(() => import("./PingChart"));

/** 圖表函式庫較大，首頁開啟詳細資訊時才下載 */
const LazyPingChart = (props: ComponentProps<typeof PingChart>) => (
  <Suspense fallback={<div className="h-72" />}>
    <PingChart {...props} />
  </Suspense>
);

export default LazyPingChart;
