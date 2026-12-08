/**
 * Content layer: the only way pages and components get content.
 *
 * Today every function reads local JSON in src/content/, which is shaped like
 * WordPress REST API responses (see WP* types in ./types.ts). To switch to the
 * client's headless WordPress, replace the `read*` helpers below with fetch calls
 * to the REST API; the mapping functions and every page stay as they are.
 */
import type { Media, SiteSettings, WPMediaRef, WPSettings } from './types';
import mediaSizes from '@/content/media.json';
import settings from '@/content/settings.json';

/* ---------------------------------------------------------------------------
 * Media
 * ------------------------------------------------------------------------- */

const sizes: Record<string, { width: number; height: number }> = mediaSizes;

/**
 * Maps a WordPress image reference to Media. Local images get their size from
 * media.json; WordPress responses carry width/height themselves.
 */
export function toMedia(ref: WPMediaRef | null | undefined, fallbackAlt = ''): Media | null {
  if (!ref?.url) return null;
  const size = ref.width && ref.height ? { width: ref.width, height: ref.height } : sizes[ref.url];
  if (!size) return null;
  return { src: ref.url, width: size.width, height: size.height, alt: ref.alt ?? fallbackAlt };
}

/* ---------------------------------------------------------------------------
 * Site settings (header, menu, footer). WordPress: an ACF options page.
 * ------------------------------------------------------------------------- */

export async function getSiteSettings(): Promise<SiteSettings> {
  const { acf, title } = settings as WPSettings;
  return {
    name: title.rendered,
    email: acf.email,
    phone: { display: acf.phone_display, href: acf.phone_href },
    address: acf.address,
    footerHeading: acf.footer_heading,
    copyright: acf.copyright,
    navGroups: acf.nav_groups.map((group) => ({
      heading: group.heading,
      items: group.items.map((item) => ({ label: item.label, href: item.url })),
    })),
    socials: acf.socials.map((s) => ({ label: s.label, network: s.network, href: s.url })),
  };
}
