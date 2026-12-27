/**
 * A length of the 1440px design (px) at the current window width, for scripts. Wider windows scale the whole
 * design up through the root font size (styles/global.css); up to 1440px the value is unchanged.
 */
export const designPx = (px: number): number =>
  (px * parseFloat(getComputedStyle(document.documentElement).fontSize)) / 16;
