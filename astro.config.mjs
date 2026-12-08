// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

/**
 * BASE_PATH lets the site live under a sub-path (for example a GitHub Pages
 * project site at /sw1-refresh/) without code changes. Defaults to '/'.
 * SITE_URL is the absolute origin used for canonical URLs, when known.
 */
const base = process.env.BASE_PATH || '/';
const site = process.env.SITE_URL || undefined;

/** Serves the component showcase at /_library during `npm run dev` only. */
const libraryRoute = {
  name: 'sw1-library-route',
  hooks: {
    /** @param {{ command: string, injectRoute: (route: { pattern: string, entrypoint: string }) => void }} options */
    'astro:config:setup': ({ command, injectRoute }) => {
      if (command === 'dev') {
        injectRoute({ pattern: '/_library', entrypoint: './src/pages/_library.astro' });
      }
    },
  },
};

export default defineConfig({
  site,
  base,
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [libraryRoute],
  devToolbar: { enabled: false },
  vite: { plugins: [tailwindcss()] },
});
