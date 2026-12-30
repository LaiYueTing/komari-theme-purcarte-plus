/** 地球元件的程式與貼圖。維基共享資源的原圖有數 MB，改用隨佈景附上的縮小版 */
const LOCAL_TEXTURES: [string, string][] = [
  ["texture_8k_earth_nightmap", "/assets/earth/night-4k.webp"],
  ["texture_8k_earth_daymap", "/assets/earth/day-4k.webp"],
  ["ESO_-_Milky_Way", "/assets/earth/stars-4k.webp"],
];

export const NIGHT_TEXTURE = LOCAL_TEXTURES[0][1];

/** 設定值是預設的維基圖片時換成隨附的版本，自訂圖片維持原樣 */
export const localTexture = (url: string) =>
  LOCAL_TEXTURES.find(([name]) => url.includes(name))?.[1] ?? url;

export const importGlobe = () => import("./GlobeRenderer");

/** 游標移到地球按鈕時先開始下載，點下去才不用等 */
export const preloadGlobe = (images: string[]) => {
  void importGlobe().catch(() => undefined);
  images.filter(Boolean).forEach((url) => {
    new Image().src = localTexture(url);
  });
};
