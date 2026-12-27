/**
 * Fluid scale generator.
 *
 * Every size in the design comes as a pair: the value on the mobile board (390px)
 * and the value on the desktop board (1440px). `fluid()` turns a pair into one CSS
 * expression that:
 *   - holds the mobile value at and below 390px,
 *   - interpolates linearly between 390px and 1440px,
 *   - keeps growing proportionally above 1440px,
 *   - stops growing at 1920px.
 *
 * Results are written into src/styles/tokens.css by `npm run tokens`.
 * Components never call this at runtime; they read the generated custom properties.
 */

export const VIEWPORT_MIN = 390;
export const VIEWPORT_MAX = 1440;
export const VIEWPORT_CAP = 1920;

const ROOT_PX = 16;

const round = (n: number, places = 4): number => Number(n.toFixed(places));
const rem = (px: number): string => `${round(px / ROOT_PX)}rem`;

/** One fluid length from a mobile and a desktop pixel value. */
export function fluid(mobilePx: number, desktopPx: number): string {
  // Negative values (letter-spacing) grow downwards, so the outer comparisons flip.
  const negative = desktopPx < 0;
  const [outer, inner] = negative ? ['min', 'max'] : ['max', 'min'];
  const capPx = (desktopPx * VIEWPORT_CAP) / VIEWPORT_MAX;
  const growAbove = `${inner}(${round((desktopPx / VIEWPORT_MAX) * 100)}vw, ${rem(capPx)})`;

  if (mobilePx === desktopPx) {
    return `${outer}(${rem(desktopPx)}, ${growAbove})`;
  }

  const slope = (desktopPx - mobilePx) / (VIEWPORT_MAX - VIEWPORT_MIN);
  const intercept = mobilePx - slope * VIEWPORT_MIN;
  const [lo, hi] = mobilePx < desktopPx ? [mobilePx, desktopPx] : [desktopPx, mobilePx];
  const between = `clamp(${rem(lo)}, calc(${rem(intercept)} + ${round(slope * 100)}vw), ${rem(hi)})`;

  return `${outer}(${between}, ${growAbove})`;
}

/* ---------------------------------------------------------------------------
 * Scale definitions: [mobile, desktop] pairs taken from the boards.
 * ------------------------------------------------------------------------- */

type Pair = readonly [mobile: number, desktop: number];

export interface TypeStep {
  size: Pair;
  lineHeight: Pair;
  tracking?: Pair;
  weight: 300 | 400 | 500 | 600;
}

/**
 * Weights: running text is Light, subheadings and names SemiBold, headings Regular. Small interface text
 * (nav, labels, buttons) and copy set over photos (panel-lead) stay Regular or Medium.
 */
export const typeScale = {
  ghost: { size: [120, 260], lineHeight: [120, 260], tracking: [-3, -8], weight: 400 },
  'numeral-lg': { size: [56, 96], lineHeight: [56, 88], tracking: [-1, -2], weight: 500 },
  display: { size: [44, 72], lineHeight: [48, 76], tracking: [-1, -1.5], weight: 400 },
  'hero-title': { size: [42, 112], lineHeight: [46, 112], tracking: [-1.25, -3.5], weight: 400 },
  'heading-panel': { size: [36, 72], lineHeight: [40, 76], tracking: [-0.75, -1.5], weight: 400 },
  'heading-xl': { size: [32, 64], lineHeight: [36, 68], tracking: [-0.5, -1.25], weight: 400 },
  'panel-title': { size: [32, 64], lineHeight: [36, 68], tracking: [-0.5, -1.5], weight: 400 },
  statement: { size: [30, 56], lineHeight: [36, 60], tracking: [-0.5, -1], weight: 400 },
  'splash-counter': { size: [110, 200], lineHeight: [110, 200], tracking: [-4.4, -8], weight: 400 },
  'stage-title': { size: [52, 120], lineHeight: [52, 120], tracking: [-1.5, -4], weight: 400 },
  'stage-count': { size: [18, 40], lineHeight: [18, 40], weight: 400 },
  'grid-title': { size: [80, 200], lineHeight: [72, 180], tracking: [-3, -8], weight: 400 },
  'grid-caption': { size: [15, 17], lineHeight: [20, 22], weight: 600 },
  'panel-lead': { size: [20, 26], lineHeight: [27, 32], weight: 400 },
  'capability-name': { size: [26, 36], lineHeight: [32, 42], tracking: [-0.25, -0.5], weight: 600 },
  'heading-lg': { size: [32, 56], lineHeight: [36, 60], tracking: [-0.5, -1], weight: 400 },
  lead: { size: [26, 42], lineHeight: [34, 52], tracking: [-0.25, -0.75], weight: 300 },
  intro: { size: [26, 40], lineHeight: [32, 48], tracking: [-0.25, -0.5], weight: 400 },
  'story-lead': { size: [24, 36], lineHeight: [31, 42], tracking: [-0.25, -0.5], weight: 400 },
  'culture-title': { size: [34, 64], lineHeight: [38, 68], tracking: [-0.75, -1.25], weight: 400 },
  'stage-heading': { size: [44, 64], lineHeight: [46, 68], tracking: [-1, -1.25], weight: 400 },
  'values-title': { size: [30, 44], lineHeight: [36, 48], tracking: [-0.5, -1], weight: 400 },
  'certs-title': { size: [30, 56], lineHeight: [34, 60], tracking: [-0.5, -1], weight: 400 },
  'value-name': { size: [22, 32], lineHeight: [28, 38], tracking: [-0.3, -0.5], weight: 600 },
  'cert-title': { size: [20, 28], lineHeight: [26, 34], tracking: [0, -0.25], weight: 600 },
  quote: { size: [24, 40], lineHeight: [32, 50], tracking: [-0.25, -0.75], weight: 300 },
  'heading-md': { size: [28, 36], lineHeight: [34, 42], tracking: [-0.25, -0.5], weight: 400 },
  'heading-sm': { size: [24, 32], lineHeight: [30, 38], tracking: [0, -0.5], weight: 400 },
  'heading-xs': { size: [22, 28], lineHeight: [28, 34], weight: 400 },
  'body-xl': { size: [18, 24], lineHeight: [27, 34], weight: 300 },
  'details-title': { size: [32, 24], lineHeight: [36, 30], tracking: [-0.5, -0.25], weight: 400 },
  'project-body': { size: [18, 17], lineHeight: [27, 26], weight: 300 },
  'spec-row': { size: [16, 14], lineHeight: [22, 20], weight: 300 },
  'related-link': { size: [18, 24], lineHeight: [24, 30], weight: 600 },
  title: { size: [18, 22], lineHeight: [24, 28], weight: 600 },
  'body-lg': { size: [16, 20], lineHeight: [25, 30], weight: 300 },
  'title-sm': { size: [16, 20], lineHeight: [22, 26], weight: 600 },
  'team-title': { size: [24, 30], lineHeight: [30, 36], tracking: [-0.5, -0.5], weight: 400 },
  'team-name': { size: [15, 17], lineHeight: [20, 22], weight: 600 },
  'team-role': { size: [12, 14], lineHeight: [17, 20], weight: 300 },
  'job-title': { size: [16, 18], lineHeight: [22, 24], weight: 600 },
  'hero-copy': { size: [16, 20], lineHeight: [24, 28], weight: 300 },
  'hero-tagline': { size: [17, 20], lineHeight: [23, 26], weight: 300 },
  'culture-item': { size: [17, 18], lineHeight: [23, 26], weight: 300 },
  'value-body': { size: [17, 19], lineHeight: [27, 28], weight: 300 },
  'cert-number': { size: [14, 24], lineHeight: [26, 34], weight: 300 },
  'cert-point': { size: [15, 18], lineHeight: [23, 27], weight: 300 },
  'founder-caption': { size: [17, 15], lineHeight: [23, 21], weight: 300 },
  nav: { size: [17, 19], lineHeight: [24, 26], weight: 400 },
  body: { size: [16, 18], lineHeight: [25, 28], weight: 300 },
  'body-sm': { size: [15, 17], lineHeight: [23, 26], weight: 300 },
  button: { size: [17, 17], lineHeight: [22, 22], weight: 500 },
  'card-label': { size: [17, 20], lineHeight: [22, 26], weight: 600 },
  'play-label': { size: [12, 15], lineHeight: [16, 20], weight: 500 },
  label: { size: [14, 15], lineHeight: [20, 20], weight: 500 },
  small: { size: [13, 14], lineHeight: [20, 20], weight: 300 },
  caption: { size: [13, 13], lineHeight: [18, 18], weight: 500 },
  eyebrow: { size: [12, 13], lineHeight: [16, 16], tracking: [1.5, 1.5], weight: 600 },
  'eyebrow-label': { size: [14, 15], lineHeight: [16, 16], weight: 600 },
  'eyebrow-label-sm': { size: [13, 15], lineHeight: [16, 16], weight: 600 },
  'step-label': { size: [10, 13], lineHeight: [16, 16], tracking: [2, 2], weight: 500 },
  micro: { size: [12, 12], lineHeight: [16, 16], weight: 500 },
  control: { size: [12, 13], lineHeight: [16, 16], weight: 600 },
  chip: { size: [10, 11], lineHeight: [14, 14], tracking: [1, 1], weight: 500 },
  'insight-date': { size: [13, 15], lineHeight: [18, 22], weight: 300 },
  'insight-summary': { size: [15, 20], lineHeight: [22, 26], weight: 300 },
  'article-title': { size: [40, 72], lineHeight: [44, 76], tracking: [-1, -1.5], weight: 400 },
  'article-body': { size: [17, 20], lineHeight: [27, 32], weight: 300 },
  'article-related': { size: [24, 24], lineHeight: [30, 30], weight: 400 },
  'article-card-title': { size: [20, 24], lineHeight: [26, 30], weight: 600 },
  'article-card-text': { size: [15, 16], lineHeight: [22, 24], weight: 300 },
} as const satisfies Record<string, TypeStep>;

/** Spacing steps (gaps, paddings, margins). */
export const spaceScale = {
  '3xs': [4, 4],
  '2xs': [8, 8],
  xs: [10, 16],
  sm: [16, 24],
  md: [20, 40],
  lg: [24, 48],
  xl: [28, 64],
  '2xl': [32, 72],
  '3xl': [48, 96],
  '4xl': [56, 120],
  '5xl': [72, 160],
  '6xl': [128, 200],
} as const satisfies Record<string, Pair>;

/** Layout lengths and component dimensions. */
export const sizeScale = {
  'margin-page': [16, 48],
  'header-top': [16, 20],
  'header-width': [200, 220],
  'header-height': [56, 56],
  'header-logo': [40, 40],
  'header-inset': [12, 12],
  'menu-width': [358, 440],
  'button-block-width': [240, 280],
  'button-block-height': [96, 112],
  'button-height': [44, 48],
  'icon-button': [44, 48],
  'social-tile': [44, 50],
  'cursor-circle': [104, 104],
  'eyebrow-square': [7, 7],
  'gallery-thumb': [56, 72],
  'card-related-width': [340, 664],
  'card-related-height': [300, 560],
  'card-portrait-width': [300, 418],
  'card-value-width': [280, 318],
  'card-arrow': [44, 64],
  'footer-logo': [120, 200],
  'footer-top': [56, 96],
  'footer-bottom': [32, 24],
  'footer-height': [602, 440],
  'page-top': [112, 200],
  'grid-gap': [10, 12],
  'grid-row-gap': [40, 96],
  'grid-bottom': [64, 120],
  'grid-caption-gap': [10, 14],
  'team-col-gap': [8, 10],
  'team-row-gap': [28, 56],
  'team-caption-gap': [10, 18],
  'team-rule-bottom': [24, 32],
  'toggle-bottom': [24, 32],
  'hero-top-fade': [140, 260],
  'section-top': [72, 120],
  'home-section-top': [36, 60],
  'who-gap': [40, 72],
  'card-label-gap': [8, 12],
  'caps-gap': [48, 140],
  'cap-image': [196, 340],
  'cap-image-bottom': [16, 48],
  'cap-row-pad': [18, 30],
  'cap-button': [40, 48],
  'cap-icon': [24, 28],
  'video-thumb-width': [116, 188],
  'video-thumb-height': [60, 104],
  'video-thumb-gap-x': [12, 24],
  'video-thumb-gap-y': [9, 14],
  'play-square': [26, 34],
  'play-icon': [11, 14],
  'play-gap': [8, 10],
  'splash-bottom': [20, 32],
  'stack-bottom': [28, 36],
  'block-gap': [32, 56],
  'row-top': [20, 28],
  'row-head-gap': [20, 32],
  'story-row-top': [40, 88],
  'values-pad': [40, 96],
  'value-row-pad': [18, 22],
  'value-body-pad': [22, 28],
  'cert-list-top': [32, 72],
  'cert-row-pad': [22, 36],
  'cert-panel-bottom': [32, 56],
  'job-arrow': [40, 44],
  'job-row-pad': [14, 18],
  'hero-next': [44, 52],
  'join-hero-top': [112, 168],
  'join-hero-gap': [24, 40],
  'join-photo-inset': [220, 200],
  'join-photo-min': [460, 540],
  'stage-pad-x': [24, 48],
  'stage-pad-top': [32, 56],
  'stage-pad-bottom': [32, 40],
  'card-pad-x': [20, 48],
  'card-pad-bottom': [24, 40],
  'culture-bottom': [56, 48],
  'spec-row-pad': [16, 14],
  'info-block-gap': [56, 64],
  'info-chips-pad': [12, 14],
  'info-para-gap': [20, 22],
  'related-top': [40, 72],
  'related-top-tight': [8, 24],
  'feature-head-gap': [16, 48],
  'feature-para-gap': [16, 18],
  'feature-list-gap': [8, 10],
  'feature-closing-top': [20, 24],
  'related-rule-top': [20, 36],
  'related-gap': [10, 20],
  'related-link-icon': [40, 48],
  'related-link-gap': [12, 16],
  'insight-row-top': [20, 24],
  'insight-row-bottom': [28, 24],
  'article-top': [104, 168],
  'article-gap': [24, 32],
  'article-date-gap': [20, 32],
  'article-image-top': [32, 64],
  'article-image-height': [320, 760],
  'article-body-top': [40, 96],
  'article-related-top': [24, 32],
  'article-card-gap': [10, 12],
} as const satisfies Record<string, Pair>;

/* ---------------------------------------------------------------------------
 * CSS output
 * ------------------------------------------------------------------------- */

const px = (n: number): string => `${n}px`;

function trackingValue([m, d]: Pair): string {
  return m === d ? px(d) : fluid(m, d);
}

export function renderTokenBlock(): string {
  const lines: string[] = [];

  lines.push('  /* Fluid type scale: --text-{step} + line-height, tracking, weight */');
  for (const [name, raw] of Object.entries(typeScale)) {
    const step = raw as TypeStep;
    lines.push(`  --text-${name}: ${fluid(...step.size)};`);
    lines.push(`  --text-${name}--line-height: ${fluid(...step.lineHeight)};`);
    lines.push(`  --text-${name}--letter-spacing: ${step.tracking ? trackingValue(step.tracking) : '0px'};`);
    lines.push(`  --text-${name}--font-weight: ${step.weight};`);
  }

  lines.push('');
  lines.push('  /* Fluid spacing scale: --spacing-{step} */');
  for (const [name, [mobile, desktop]] of Object.entries(spaceScale)) {
    lines.push(`  --spacing-${name}: ${fluid(mobile, desktop)};`);
  }

  lines.push('');
  lines.push('  /* Layout lengths and component sizes: --size-{name} */');
  for (const [name, [mobile, desktop]] of Object.entries(sizeScale)) {
    lines.push(`  --size-${name}: ${fluid(mobile, desktop)};`);
  }

  return lines.join('\n');
}
