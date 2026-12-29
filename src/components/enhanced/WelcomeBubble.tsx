import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Building2,
  CalendarDays,
  Globe,
  MapPin,
  Monitor,
  Network,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { useIsMobile } from "@/hooks/useMobile";
import { useUserGeo } from "./useUserGeo";
import { OPEN_WELCOME_EVENT } from "./welcomeEvent";
import "./welcomeBubble.css";

const VISIBLE_TIME = 8000;
const SEEN_KEY = "welcomeBubbleSeen";

const SYSTEMS: [RegExp, string][] = [
  [/android/i, "Android"],
  [/iPad|iPhone|iPod/, "iOS"],
  [/macintosh|mac os x/i, "macOS"],
  [/windows phone/i, "Windows Phone"],
  [/windows/i, "Windows"],
  [/linux/i, "Linux"],
];

// 順序不可調換：Edge 與 Chrome 的識別字串都包含 Safari
const BROWSERS: [RegExp, string][] = [
  [/Edg/, "Edge"],
  [/Firefox|FxiOS/, "Firefox"],
  [/Chrome|CriOS/, "Chrome"],
  [/Safari/, "Safari"],
];

const detect = (rules: [RegExp, string][]) =>
  rules.find(([pattern]) => pattern.test(navigator.userAgent))?.[1];

// 品牌圖示
const SYSTEM_ICONS: Record<string, string> = {
  Windows:
    "M0 3.449L9.75 2.1v9.451H0m10.949-9.602L24 0v11.4H10.949M0 12.6h9.75v9.451L0 20.699M10.949 12.6H24V24l-12.9-1.801",
  Apple:
    "M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z",
  Android:
    "M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85a.637.637 0 0 0-.83.22l-1.88 3.24a11.43 11.43 0 0 0-8.94 0L5.65 5.67a.643.643 0 0 0-.87-.2c-.28.18-.37.54-.22.83L6.4 9.48A10.81 10.81 0 0 0 1 18h22a10.81 10.81 0 0 0-5.4-8.52zM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z",
};

const SystemIcon = ({ system = "" }: { system?: string }) => {
  const path = SYSTEM_ICONS[/OS$/.test(system) ? "Apple" : system.split(" ")[0]];
  if (!path) return <Monitor aria-hidden="true" />;
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={path} />
    </svg>
  );
};

// 登記名稱不易辨識的台灣電信業者
const ISP_NAMES: Record<number, string> = {
  3462: "中華電信 HiNet",
  4780: "遠傳 Seednet",
  9674: "遠傳電信",
  9924: "台灣固網",
  17421: "中華電信行動",
  24158: "台灣大哥大",
};

// 位置查詢只提供英文地名，台灣縣市改以中文顯示
const TAIWAN_PLACES: Record<string, string> = {
  taipei: "台北",
  "new taipei": "新北",
  taoyuan: "桃園",
  taichung: "台中",
  tainan: "台南",
  kaohsiung: "高雄",
  keelung: "基隆",
  hsinchu: "新竹",
  miaoli: "苗栗",
  changhua: "彰化",
  nantou: "南投",
  yunlin: "雲林",
  chiayi: "嘉義",
  pingtung: "屏東",
  yilan: "宜蘭",
  hualien: "花蓮",
  taitung: "台東",
  penghu: "澎湖",
  kinmen: "金門",
  lienchiang: "連江",
};

/** 城市不在清單內（例如只查到行政區）時，改用所屬縣市 */
const taiwanPlace = (...names: string[]) =>
  names
    .map(
      (name) =>
        TAIWAN_PLACES[name.toLowerCase().replace(/ (city|county|district)$/, "")]
    )
    .find(Boolean);

const countryName = (code: string, language: string) => {
  try {
    return code && new Intl.DisplayNames(language, { type: "region" }).of(code);
  } catch {
    return "";
  }
};

/** 點一下可遮住內容，方便截圖分享 */
const Secret = ({ icon: Icon, value }: { icon: LucideIcon; value: string }) => {
  const [hidden, setHidden] = useState(false);
  return (
    <li className="cursor-pointer" onClick={() => setHidden(!hidden)}>
      <Icon aria-hidden="true" />
      <span className={hidden ? "spoiler" : undefined}>{value}</span>
    </li>
  );
};

const Item = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <li>
    {icon}
    <span>{children}</span>
  </li>
);

export function WelcomeBubble() {
  const { geo, loading } = useUserGeo();
  const { welcomeBubbleSiteName, welcomeBubbleLogoUrl, welcomeBubbleLogoShape } =
    useAppConfig();
  const { t, i18n } = useLocale();
  const isMobile = useIsMobile();
  const [visible, setVisible] = useState(false);
  const [closed, setClosed] = useState(false);

  const title = welcomeBubbleSiteName || t("enhanced.welcome.title");
  const system = detect(SYSTEMS);
  const browser = detect(BROWSERS) || t("enhanced.welcome.unknownBrowser");
  const date = useMemo(
    () =>
      new Date().toLocaleDateString(i18n.language, {
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
    [i18n.language]
  );
  const country = countryName(geo.countryCode, i18n.language) || geo.country;
  const message = country
    ? t("enhanced.welcome.messageCountry", { country })
    : t("enhanced.welcome.messageDefault");
  const isChinese = i18n.language.startsWith("zh");
  const place =
    (isChinese &&
      geo.countryCode === "TW" &&
      taiwanPlace(geo.city, geo.region)) ||
    geo.city ||
    geo.region;
  const isp = (isChinese && ISP_NAMES[geo.asn ?? 0]) || geo.isp;

  const open = useCallback(() => setVisible(true), []);
  const close = useCallback(() => {
    setVisible(false);
    setClosed(true);
    sessionStorage.setItem(SEEN_KEY, "true");
  }, []);

  // 取得訪客資訊後自動顯示數秒；手機畫面較小，每次造訪只顯示一次
  useEffect(() => {
    if (loading || (isMobile && sessionStorage.getItem(SEEN_KEY))) return;
    open();
    const timer = setTimeout(close, VISIBLE_TIME);
    // 手動開啟後不再自動隱藏
    const keep = () => clearTimeout(timer);
    window.addEventListener(OPEN_WELCOME_EVENT, keep);
    return () => {
      keep();
      window.removeEventListener(OPEN_WELCOME_EVENT, keep);
    };
  }, [loading, isMobile, open, close]);

  useEffect(() => {
    window.addEventListener(OPEN_WELCOME_EVENT, open);
    return () => window.removeEventListener(OPEN_WELCOME_EVENT, open);
  }, [open]);

  return (
    <>
      {/* 電腦版收合後以左下角按鈕重新開啟；手機版由選單開啟 */}
      {!isMobile && (
        <button
          className={`welcome-ball${closed && !visible ? " show" : ""}`}
          onClick={() => window.dispatchEvent(new Event(OPEN_WELCOME_EVENT))}
          title={title}
          aria-label={title}>
          <UserRound size={24} />
        </button>
      )}
      <section
        className={`welcome-bubble${visible ? " show" : ""}`}
        aria-label={title}
        inert={!visible}>
        <header>
          {welcomeBubbleLogoUrl && (
            <img
              src={welcomeBubbleLogoUrl}
              data-shape={welcomeBubbleLogoShape}
              alt=""
            />
          )}
          <div>
            <h3>{title}</h3>
            <p>{message}</p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label={t("enhanced.welcome.close")}>
            <X size={18} />
          </button>
        </header>
        <ul>
          <Item icon={<SystemIcon system={system} />}>
            {system || t("enhanced.welcome.unknownDevice")}
          </Item>
          <Item icon={<Globe aria-hidden="true" />}>
            {browser} {t("enhanced.welcome.browserSuffix")}
          </Item>
          {geo.ip && <Secret icon={Network} value={geo.ip} />}
          {place && <Secret icon={MapPin} value={place} />}
          <Item icon={<CalendarDays aria-hidden="true" />}>{date}</Item>
          {isp && <Secret icon={Building2} value={isp} />}
        </ul>
      </section>
    </>
  );
}
