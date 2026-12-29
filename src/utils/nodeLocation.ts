import { COORD_MAP, resolveCountryCode } from "@/components/enhanced/emojiMap";
import type { NodeData } from "@/types/node";

export interface NodeLocation {
  id: string;
  country: string;
  lat: number;
  lng: number;
  label: string;
}

interface City {
  country: string;
  lat: number;
  lng: number;
  // 依序為繁體、簡體、英文、日文名稱
  names: [string, string, string, string];
  alias?: string[];
}

// 節點的地區只有國家；名稱或公開備註含有以下城市時，改標在城市的位置
const CITIES: City[] = [
  { country: "JP", lat: 35.68, lng: 139.69, names: ["東京", "东京", "Tokyo", "東京"] },
  { country: "JP", lat: 34.69, lng: 135.5, names: ["大阪", "大阪", "Osaka", "大阪"] },
  { country: "KR", lat: 37.57, lng: 126.98, names: ["首爾", "首尔", "Seoul", "ソウル"] },
  { country: "KR", lat: 37.88, lng: 127.73, names: ["春川", "春川", "Chuncheon", "春川"] },
  { country: "US", lat: 33.45, lng: -112.07, names: ["鳳凰城", "凤凰城", "Phoenix", "フェニックス"] },
  { country: "US", lat: 34.05, lng: -118.24, names: ["洛杉磯", "洛杉矶", "Los Angeles", "ロサンゼルス"], alias: ["LAX"] },
  { country: "US", lat: 37.34, lng: -121.89, names: ["聖荷西", "圣何塞", "San Jose", "サンノゼ"], alias: ["SJC"] },
  { country: "US", lat: 47.61, lng: -122.33, names: ["西雅圖", "西雅图", "Seattle", "シアトル"] },
  { country: "US", lat: 32.78, lng: -96.8, names: ["達拉斯", "达拉斯", "Dallas", "ダラス"] },
  { country: "US", lat: 41.88, lng: -87.63, names: ["芝加哥", "芝加哥", "Chicago", "シカゴ"] },
  { country: "US", lat: 39.04, lng: -77.49, names: ["阿什本", "阿什本", "Ashburn", "アッシュバーン"] },
  { country: "US", lat: 40.71, lng: -74.01, names: ["紐約", "纽约", "New York", "ニューヨーク"] },
  { country: "DE", lat: 50.11, lng: 8.68, names: ["法蘭克福", "法兰克福", "Frankfurt", "フランクフルト"] },
  { country: "AU", lat: -33.87, lng: 151.21, names: ["雪梨", "悉尼", "Sydney", "シドニー"] },
];

const nameIndex = (language: string) => {
  if (/^zh-(CN|SG|Hans)/i.test(language)) return 1;
  if (/^zh/i.test(language)) return 0;
  if (/^ja/i.test(language)) return 3;
  return 2;
};

export const countryName = (code: string, language: string) => {
  const index = nameIndex(language);
  if (code === "TW") return ["台灣", "台湾", "Taiwan", "台湾"][index];
  if (code === "HK") return ["香港", "香港", "Hong Kong", "香港"][index];
  if (code === "MO") return ["澳門", "澳门", "Macao", "マカオ"][index];
  try {
    return new Intl.DisplayNames([language], { type: "region" }).of(code) || code;
  } catch {
    return code;
  }
};

export const resolveNodeLocation = (
  node: Pick<NodeData, "name" | "region" | "public_remark">,
  language: string
): NodeLocation | null => {
  const country = resolveCountryCode(node.region);
  if (!country) return null;

  const text = `${node.name} ${node.public_remark || ""}`.toLowerCase();
  const city = CITIES.find(
    (item) =>
      item.country === country &&
      [...item.names, ...(item.alias || [])].some((name) =>
        text.includes(name.toLowerCase())
      )
  );
  if (city) {
    return {
      id: `${country}:${city.names[2]}`,
      country,
      lat: city.lat,
      lng: city.lng,
      label: city.names[nameIndex(language)],
    };
  }

  const coords = COORD_MAP[country];
  if (!coords) return null;
  return {
    id: country,
    country,
    lat: coords[0],
    lng: coords[1],
    label: countryName(country, language),
  };
};
