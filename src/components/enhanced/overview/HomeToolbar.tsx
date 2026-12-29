import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, LayoutDashboard, Map as MapIcon } from "lucide-react";
import { useLocale } from "@/config/hooks";
import "./overview.css";

interface Section {
  open: boolean;
  onToggle: () => void;
}

const Greeting = ({ showClock }: { showClock: boolean }) => {
  const { t, i18n } = useLocale();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const hour = now.getHours();
  const period =
    hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 18 ? "afternoon" : "evening";
  return (
    <p className="home-greeting">
      <b>{t(`enhanced.overview.${period}`)} 👋</b>
      <time dateTime={now.toISOString()}>
        <span className="home-date">
          {now
            .toLocaleDateString(i18n.language, {
              year: "numeric",
              month: "long",
              day: "numeric",
              weekday: "long",
            })
            // 中文與日文的日期和星期之間沒有空格
            .replace(/日(?=\S)/, "日 ")}
        </span>{" "}
        {showClock &&
          now.toLocaleTimeString(i18n.language, { hourCycle: "h23" })}
      </time>
    </p>
  );
};

/** 首頁頂端的問候與區塊開關 */
export const HomeToolbar = ({
  overview,
  map,
  showClock,
  children,
}: {
  overview?: Section;
  map?: Section;
  showClock: boolean;
  children?: ReactNode;
}) => {
  const { t } = useLocale();
  const sections = [
    { key: "overview", name: t("enhanced.overview.title"), icon: LayoutDashboard, section: overview },
    { key: "map", name: t("enhanced.overview.map"), icon: MapIcon, section: map },
  ];

  return (
    <div className="home-toolbar purcarte-blur theme-card-style">
      <Greeting showClock={showClock} />
      <div className="home-switches">
        {children}
        {sections.map(({ key, name, icon: Icon, section }) =>
          section ? (
            <button
              key={key}
              type="button"
              className="home-switch"
              data-switch={key}
              aria-expanded={section.open}
              title={t(
                section.open ? "enhanced.overview.hide" : "enhanced.overview.show",
                { name }
              )}
              onClick={section.onToggle}>
              <Icon size={14} />
              {name}
              <ChevronDown size={13} className="home-switch-arrow" />
            </button>
          ) : null
        )}
      </div>
    </div>
  );
};
