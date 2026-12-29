export interface LabelInput {
  id: string;
  // 標記點的位置
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LabelBox {
  // 標籤左上角
  left: number;
  top: number;
  // 引線接到標籤邊緣的位置
  anchorX: number;
  anchorY: number;
}

interface Bounds {
  width: number;
  height: number;
  // 上方保留給標題列的高度
  top: number;
}

const DIRECTIONS = 24;
const DISTANCES = [16, 34, 56, 82, 112, 146];
const MARGIN = 6;

const overlap = (
  a: { left: number; top: number; width: number; height: number },
  b: { left: number; top: number; width: number; height: number },
  gap: number
) => {
  const w =
    Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left) + gap;
  const h =
    Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top) + gap;
  return w > 0 && h > 0 ? w * h : 0;
};

const cross = (
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number
) => {
  const side = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) =>
    (qx - px) * (ry - py) - (qy - py) * (rx - px);
  return (
    side(ax, ay, bx, by, cx, cy) * side(ax, ay, bx, by, dx, dy) < 0 &&
    side(cx, cy, dx, dy, ax, ay) * side(cx, cy, dx, dy, bx, by) < 0
  );
};

/**
 * 替地圖標籤找出互不重疊的位置。
 * 每個標籤在標記點四周的候選位置中挑成本最低者，反覆幾輪直到穩定。
 */
export const layoutLabels = (
  inputs: LabelInput[],
  bounds: Bounds
): Record<string, LabelBox> => {
  const candidatesOf = (input: LabelInput) => {
    const list: Array<LabelBox & { distance: number }> = [];
    for (const distance of DISTANCES) {
      for (let i = 0; i < DIRECTIONS; i++) {
        const angle = (i / DIRECTIONS) * Math.PI * 2;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        const anchorX = input.x + dx * distance;
        const anchorY = input.y + dy * distance;
        list.push({
          distance,
          anchorX,
          anchorY,
          left: anchorX + ((dx - 1) / 2) * input.width,
          top: anchorY + ((dy - 1) / 2) * input.height,
        });
      }
    }
    return list;
  };

  const placed = new Map<string, LabelBox>();
  const cost = (input: LabelInput, box: LabelBox & { distance: number }) => {
    const rect = { ...box, width: input.width, height: input.height };
    let total = box.distance * 1.2;
    const outside =
      Math.max(0, MARGIN - rect.left) +
      Math.max(0, bounds.top - rect.top) +
      Math.max(0, rect.left + rect.width - bounds.width + MARGIN) +
      Math.max(0, rect.top + rect.height - bounds.height + MARGIN);
    total += outside * 200;
    for (const other of inputs) {
      // 不遮住任何標記點
      total +=
        overlap(rect, { left: other.x - 7, top: other.y - 7, width: 14, height: 14 }, 0) * 6;
      if (other.id === input.id) continue;
      const otherBox = placed.get(other.id);
      if (!otherBox) continue;
      total += overlap(
        rect,
        { ...otherBox, width: other.width, height: other.height },
        6
      ) * 10;
      if (
        cross(
          input.x, input.y, box.anchorX, box.anchorY,
          other.x, other.y, otherBox.anchorX, otherBox.anchorY
        )
      ) {
        total += 400;
      }
    }
    return total;
  };

  const pool = inputs.map((input) => ({ input, list: candidatesOf(input) }));
  for (let round = 0; round < 4; round++) {
    let changed = false;
    for (const { input, list } of pool) {
      let best = list[0];
      let bestCost = Infinity;
      for (const box of list) {
        const value = cost(input, box);
        if (value < bestCost) {
          best = box;
          bestCost = value;
        }
      }
      if (placed.get(input.id) !== best) {
        placed.set(input.id, best);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return Object.fromEntries(placed);
};
