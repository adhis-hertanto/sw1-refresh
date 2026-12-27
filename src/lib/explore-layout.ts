/**
 * Seeded card layout for the Projects Explore canvas.
 *
 * The canvas repeats one "tile" that holds every project card. Positions come from the
 * design board's deterministic maths (a linear congruential generator, seed 7), so the
 * layout is identical on every build. Each card keeps its photo's own proportions, at the area of the board's
 * card in that place, and stays inside its cell so no two cards overlap. Two layouts exist: desktop (cards at design size)
 * and mobile (cards at 46% in a smaller tile). Everything here is in design units; the
 * canvas island multiplies by a scale to fit the viewport.
 */

export type ExploreLayoutName = 'desktop' | 'mobile';

export interface ExploreItem {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ExploreLayout {
  tileWidth: number;
  tileHeight: number;
  /** How far cards reach past the right and bottom edge of the tile (0 if none). */
  overhangX: number;
  overhangY: number;
  /** Where the pan starts (design units): the ghost title stays partly uncovered. */
  start: { x: number; y: number };
  items: ExploreItem[];
}

const COLUMNS = 5;
const ROWS = 5;
const DEFAULT_SIZE = [260, 190] as const;
const SIZES: ReadonlyArray<readonly [number, number]> = [
  DEFAULT_SIZE,
  [200, 260],
  [300, 210],
  [230, 230],
  [340, 230],
  [210, 280],
];

const PARAMS: Record<
  ExploreLayoutName,
  { tileWidth: number; tileHeight: number; scale: number; start: { x: number; y: number } }
> = {
  desktop: { tileWidth: 2500, tileHeight: 1700, scale: 1, start: { x: -380, y: -260 } },
  mobile: { tileWidth: 1100, tileHeight: 1250, scale: 0.46, start: { x: -60, y: -80 } },
};

/** The most of its cell a card may take, each way, and the least space to the next card (design units at scale 1). */
const MAX_SHARE = 0.86;
const GAP = 40;

/** Builds the layout for one card per photo proportion (width / height; row-major, in list order). */
export function exploreLayout(name: ExploreLayoutName, ratios: readonly number[]): ExploreLayout {
  const { tileWidth, tileHeight, scale, start } = PARAMS[name];
  const cellWidth = tileWidth / COLUMNS;
  const cellHeight = tileHeight / ROWS;
  let seed = 7;
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  const items = ratios.map((ratio, i): ExploreItem => {
    const column = i % COLUMNS;
    const row = Math.floor(i / COLUMNS);
    const [baseWidth, baseHeight] = SIZES[(i * 7 + row) % SIZES.length] ?? DEFAULT_SIZE;
    const fittedWidth = Math.min(
      Math.sqrt(baseWidth * baseHeight * ratio) * scale,
      cellWidth * MAX_SHARE,
      cellHeight * MAX_SHARE * ratio,
    );
    const width = Math.round(fittedWidth);
    const height = Math.round(fittedWidth / ratio);
    const roomX = Math.max(0, cellWidth - width - GAP * scale);
    const x = Math.round(
      column * cellWidth +
        (row % 2 ? cellWidth * 0.35 : 0) +
        random() * Math.min(roomX, Math.max(0, cellWidth * 0.55 - width * 0.4)),
    );
    const y = Math.round(row * cellHeight + random() * Math.max(0, cellHeight - height) * 0.8);
    return { x: x % tileWidth, y: y % tileHeight, width, height };
  });

  const overhangX = Math.max(0, ...items.map((item) => item.x + item.width - tileWidth));
  const overhangY = Math.max(0, ...items.map((item) => item.y + item.height - tileHeight));
  return { tileWidth, tileHeight, overhangX, overhangY, start, items };
}
