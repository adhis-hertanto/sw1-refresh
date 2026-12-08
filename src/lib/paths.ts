/**
 * Prefixes a site-relative path with the configured base path (BASE_PATH),
 * so links and public assets keep working when the site is served from a sub-path.
 * Absolute URLs, mailto:, tel: and hash links pass through unchanged.
 */
export function withBase(path: string): string {
  if (/^([a-z]+:|#|\/\/)/i.test(path)) return path;
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}`;
}
