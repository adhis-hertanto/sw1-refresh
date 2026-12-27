/**
 * Board values and layout maths of the floating-photo stages (Home's All Projects, Join Us' intro).
 * Drawn by components/ui/StageCard.astro and moved by islands/float-stage.ts.
 */
import type { Media } from '@/lib/types';

/**
 * Where a card sits and how it moves: left (% of the panel), width (px at 1440px wide, or at 390px on
 * phones), z layer (1 behind the text, 4 over it), speed, entry.
 */
export interface Spot {
  x: number;
  w: number;
  z: 1 | 4;
  s: number;
  e: number;
}

/** Desktop and phone boards of one card; without `phone` it is not shown on phones. */
export interface CardSpots {
  desktop: Spot;
  phone?: Spot;
}

/**
 * Cards keep their photo's own proportions. The board widths were drawn for 3:4 cards, so a wider photo
 * gets a wider card of about the same area, up to MAX_WIDEN times the board width.
 */
const BOARD_RATIO = 3 / 4;
const MAX_WIDEN = 1.5;
const shapeOf = (media: Media | null) => {
  const ratio = media?.width && media.height ? media.width / media.height : BOARD_RATIO;
  return { ratio, widen: Math.min(MAX_WIDEN, Math.sqrt(ratio / BOARD_RATIO)) };
};

/** Static layout: where a card sits after 1.45 H of travel, as a share of the panel height (K) and an opacity. */
const STATIC_SCROLL = 1.45;
const REFERENCE_HEIGHT = 800;
const staticSpot = ({ s, e }: Spot) => {
  const k = 1 + (e - STATIC_SCROLL) * s;
  const opacity = Math.min(1, Math.max(0, ((1 - k) * REFERENCE_HEIGHT - 40) / (REFERENCE_HEIGHT * 0.45)));
  return {
    top: `calc(${k.toFixed(4)} * 100svh + 2.5rem)`,
    opacity: opacity.toFixed(3),
    shown: k > -0.7 && opacity > 0,
  };
};

export function layOutCard(spots: CardSpots, photo: Media | null) {
  const desktop = staticSpot(spots.desktop);
  const phone = spots.phone ? staticSpot(spots.phone) : null;
  const { ratio, widen } = shapeOf(photo);
  return {
    style: {
      '--ratio': ratio.toFixed(4),
      '--x': `${spots.phone?.x ?? 0}%`,
      '--w': `${((spots.phone?.w ?? 0) * widen).toFixed(1)}`,
      '--z': `${spots.phone?.z ?? 1}`,
      '--st': phone?.top ?? '0px',
      '--so': phone?.opacity ?? '0',
      '--lx': `${spots.desktop.x}%`,
      '--lw': `${(spots.desktop.w * widen).toFixed(1)}`,
      '--lz': `${spots.desktop.z}`,
      '--lst': desktop.top,
      '--lso': desktop.opacity,
    },
    hideOnPhone: !phone?.shown,
    hideOnDesktop: !desktop.shown,
  };
}
