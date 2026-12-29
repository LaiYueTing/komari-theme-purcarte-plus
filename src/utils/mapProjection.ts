/**
 * 世界地圖投影：以東經 150 度為中心的米勒投影，1 度經度 = 10 單位。
 * 必須與 scripts/build-world-map.cjs 產生輪廓時使用的投影一致。
 */
const CENTER_LNG = 150;

export const project = (lat: number, lng: number): [number, number] => {
  const x = ((((lng - CENTER_LNG + 180) % 360) + 360) % 360) * 10;
  const phi = (lat * Math.PI) / 180;
  const y =
    -1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * phi)) * (1800 / Math.PI);
  return [x, y];
};
