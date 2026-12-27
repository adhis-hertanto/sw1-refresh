# SW1 Solutions: marketing site (front-end proof of concept)

Static Astro site built from the design boards in `/design`. Every page is `noindex, nofollow`; there is no deployment yet.

Stack: Astro 7, Tailwind CSS 4 (via `@tailwindcss/vite`), TypeScript (strict), vanilla TypeScript islands, Lenis (slower wheel scrolling). No UI framework.

## Running it

Requires Node 22.23.4 or newer (Astro's minimum; check with `node -v`).

```bash
npm install
npm run dev        # http://localhost:4321, includes the /_library component page
npm run build      # astro check + static build into dist/
npm run preview    # serve dist/
npm run lint       # ESLint
npm run format     # Prettier
npm run tokens     # regenerate the fluid tokens in src/styles/tokens.css
npm run media      # regenerate src/content/media.json (image dimensions) after adding images
```

### Environment variables

Copy `.env.example` to `.env` when needed. All are optional.

| Variable                                                    | Purpose                                                                                   |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `BASE_PATH`                                                 | Sub-path the site is served from, e.g. `/sw1-refresh/` for GitHub Pages. Defaults to `/`. |
| `SITE_URL`                                                  | Absolute site URL (Astro `site`).                                                         |
| `PUBLIC_CONTACT_ENDPOINT`                                   | Contact Form 7 REST endpoint. Unset: the contact form simulates a successful send.        |
| `PUBLIC_CONTACT_FORM_ID`                                    | Contact Form 7 form id.                                                                   |
| `PUBLIC_APPLICATION_ENDPOINT`, `PUBLIC_APPLICATION_FORM_ID` | The same for the job application form.                                                    |

Every internal link and asset path goes through `withBase()` (`src/lib/paths.ts`), so a build with `BASE_PATH` set works from a sub-path. Font URLs in CSS are prefixed by Vite automatically.

## Folder structure

```
design/                  Reference only (boards, assets, content, design system). Nothing in src/ imports from it.
public/fonts/            HK Grotesk 300/400/500/600 (woff2)
public/images/           Site images (projects, services, team, pages), already resized to WebP
public/videos/           Looping background videos (muted H.264, no audio track)
scripts/                 build-tokens.ts, build-media.ts
src/
  styles/tokens.css      Design tokens (Tailwind @theme). The fluid block is generated, do not hand-edit it.
  styles/global.css      Fonts, base styles, focus ring, reduced motion, page-state variants
  lib/fluid.ts           The fluid scale definitions and the clamp() generator
  lib/content.ts         Content layer (the only file that reads src/content/*.json)
  lib/types.ts           Domain types and the WordPress REST shapes they are mapped from
  lib/forms.ts           Contact form submission (simulated / Contact Form 7)
  lib/paths.ts           withBase()
  content/               WordPress-REST-shaped JSON: projects, services, team, jobs, posts, pages, settings, media
  components/ui/         Primitives: Button, Heading, Text, Image, Placeholder, Modal, Carousel, Icon, ...
  components/layout/     Container, Section, TwoColumn, Header, Menu, Footer
  components/sections/   Page sections composed only from ui/ and layout/ components
  islands/               Vanilla TS behaviour (menu, modal, carousels, splash, sticky stack, contact form, ...)
  layouts/BaseLayout.astro
  pages/                 index, about, studio, contact, join-us, sustainability, digital-future,
                         capabilities/index, capabilities/[slug], projects/index, projects/[slug],
                         insights/index, insights/[slug], _library
```

`/_library` shows every token and component. It is injected only by `astro dev` and never built.

## Fluid tokens

All type, spacing and component sizes are fluid. Each token is a `[mobile, desktop]` pair in pixels in `src/lib/fluid.ts` (`typeScale`, `spaceScale`, `sizeScale`):

- 390px wide → the mobile value, 1440px → the desktop value, linear in between (`clamp()`).
- Above 1440 the whole design scales up with the window, with no upper limit: the root font size becomes 1/90 of the window's width (`styles/global.css`), so every rem grows and the page looks as it does at 1440. Write sizes as tokens, rem or vw, never fixed px (hairlines excepted); scripts use `designPx()` from `src/lib/design-px.ts`.

To change a size, edit its pair in `fluid.ts` and run `npm run tokens`; this rewrites the block between `GENERATED:START` and `GENERATED:END` in `tokens.css`. Use them as ordinary Tailwind utilities (`text-heading-lg`, `gap-md`, `w-(--size-icon-button)`).

Tailwind's default theme is reset, so only these tokens exist (no `p-4`, no `text-xl`). Breakpoints are `sm` (640px) and `lg` (1024px) and are used only for structural changes (stacking, column counts), never for sizes.

### Grid

Every section sits on one page grid, the `page-grid` utility in `src/styles/global.css`: 4 columns on phones, 8 from 640px, 12 from 1024px, with `--spacing-sm` as the gutter, between the page margins. Give each block a column span (`col-span-4 lg:col-span-6`) instead of its own column template, gap or maximum width. The floating photo stages, the angled Who we are cards and centred text are the only exceptions.

## Components

- Every visual decision lives in exactly one component; variations are props (`<Button variant="outline" tone="dark">`). Each component starts with a comment listing its props.
- Arbitrary Tailwind values (`[...]`) are allowed only in `src/styles` and `src/components/ui`. Sections, layout, pages and islands use tokens and components only.
- To change how something looks everywhere, edit the ui component (or its token). To change a page, edit its section. Pages only fetch content and compose sections.
- Images go through `Image`, which falls back to `Placeholder` (`#E5E5E5` on light, `#3A3A3A` on dark) when there is no source.
- Interactive behaviour lives in `src/islands/*.ts`, wired by `data-*` attributes and loaded with a `<script>` in the component that needs it. Islands support several instances per page and respect `prefers-reduced-motion`.

## WordPress hooks

The JSON in `src/content/` mirrors the WordPress REST API, and `src/lib/content.ts` maps it to the domain types in `types.ts`. To go live against the client's WordPress, replace the JSON reads in `content.ts` with `fetch` calls; pages and components stay unchanged. The mapping per function is documented at the top of `content.ts`:

| Function                    | Source                                                     |
| --------------------------- | ---------------------------------------------------------- |
| `getProjects`, `getProject` | `projects` custom post type + ACF; galleries from Modula   |
| `getServices`, `getService` | `services` custom post type + ACF                          |
| `getTeam`                   | `awsm_team_member` (AWSM Team plugin)                      |
| `getPosts`, `getPost`       | Posts in the "insights" category (data only, no pages yet) |
| `getJobs`                   | `jobs` custom post type                                    |
| `getPage(slug)`             | Pages + ACF field groups (pages are built in Bricks today) |
| `getSiteSettings`           | ACF options page (contact details, nav, socials)           |

After adding real images, run `npm run media` so their dimensions are known at build time. Images are served as they are, so resize them first (about 1920px on the long edge). A video is added with a `video` field next to an image's `url`; the image is its poster and fallback. Keep file names and alt text free of the names of clients the copy leaves anonymous.

## Form hook

`src/lib/forms.ts` exports `submitForm(kind, values)`, the only place the contact form and the job application form talk to a backend.

- With a form's endpoint unset it waits 600ms and succeeds (demo): **nothing is sent**. Set both endpoints before launch.
- With `PUBLIC_CONTACT_ENDPOINT` / `PUBLIC_APPLICATION_ENDPOINT` set, it posts to Contact Form 7's REST endpoint
  (`/wp-json/contact-form-7/v1/contact-forms/<id>/feedback`) and maps CF7's `invalid_fields` back onto the form.
  Make sure `FORMS[kind].fields` matches the CF7 form's field names, and that the CF7 file field allows the resume's types and size.

Validation, error messages, the sending state and the success state are handled by `src/islands/form.ts`; the shared markup is `components/ui/FormShell.astro`. Without JavaScript a form still works as a plain HTML form.
