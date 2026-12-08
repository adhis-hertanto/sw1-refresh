/**
 * Photo grid rhythm for any number of images.
 *
 * Rows alternate between a 2-up row and a full-width row, cycling through a pattern of row sizes:
 *   desktop  [2, 1]  2-up, full, 2-up, full, ...   (16 images: 5 x [2-up, full], then 16 full)
 *   mobile   [1, 2]  full, 2-up, full, 2-up, ...   (16 images: full, 5 x [2-up, full])
 * The one rule beyond the cycle: a 2-up row that has only one image left is shown full width, so a
 * grid never ends on a lone half-width tile. Both examples above end with image 16 full width.
 */

export type RowPattern = readonly number[];

export const DESKTOP_ROWS: RowPattern = [2, 1];
export const MOBILE_ROWS: RowPattern = [1, 2];

/** Splits image indexes 0..count-1 into rows following the pattern. */
export function photoRows(count: number, pattern: RowPattern): number[][] {
  const rows: number[][] = [];
  let next = 0;
  for (let row = 0; next < count; row += 1) {
    const size = Math.min(pattern[row % pattern.length] ?? 1, count - next);
    rows.push(Array.from({ length: size }, (_, offset) => next + offset));
    next += size;
  }
  return rows;
}

/** For each image: true when it sits alone in its row (full width). */
export function fullWidthFlags(count: number, pattern: RowPattern): boolean[] {
  const flags = new Array<boolean>(count).fill(false);
  for (const row of photoRows(count, pattern)) {
    if (row.length === 1) flags[row[0] ?? 0] = true;
  }
  return flags;
}
