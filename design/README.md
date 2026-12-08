# SW1 Website Refresh: design source

This folder is the spec for the SW1 Solutions website. It was exported from the design canvas on 8 December 2026. Build the site from it; do not ship these files as-is.

## What's here

| Folder | Contents |
|---|---|
| `boards/` | One `.dc.html` board per page, desktop (1440px) and `-Mobile` (390px). `canvas.json` lists every board, its page and its size. `Splash.dc.html` is a storyboard of the intro animation, not a page. |
| `assets/` | Optimised WebP images, grouped by page. Board image paths (`assets/...`) point here. |
| `content/` | Structured content pulled from the boards (see below). |
| `design-system/` | SW1 design tokens (`tokens.json`), HK Grotesk fonts (Light 300 to Bold 700) and the design-system component bundle the boards were built with. |

## Boards and pages

| Page | Desktop board | Mobile board |
|---|---|---|
| Home (with intro splash) | `Main.dc.html` | `Home-Mobile.dc.html` |
| Projects, Explore view | `Projects-Explore.dc.html` | `Projects-Explore-Mobile.dc.html` |
| Projects, Grid view | `Projects-Grid.dc.html` | `Projects-Grid-Mobile.dc.html` |
| Project details (Arup) | `Project-Details.dc.html` | `Project-Details-Mobile.dc.html` |
| Capabilities | `Capabilities.dc.html` | `Capabilities-Mobile.dc.html` |
| Service details (Design + Build) | `Service-Details.dc.html` | `Service-Details-Mobile.dc.html` |
| Studio | `Studio.dc.html` | `Studio-Mobile.dc.html` |
| About | `About.dc.html` | `About-Mobile.dc.html` |
| Contact | `Contact.dc.html` | `Contact-Mobile.dc.html` |
| Sustainability | `Sustainability.dc.html` | `Sustainability-Mobile.dc.html` |
| Digital Future | `Futurescape.dc.html` | `Futurescape-Mobile.dc.html` |
| Join Us | `Join-Us.dc.html` | `Join-Us-Mobile.dc.html` |

### Reading a board

- Markup sits inside `<x-dc>`. Styles are inline. `{{ name }}` is a value computed in the board's `<script type="text/x-dc">` (a `class Component` with `renderVals()`), which also holds the interaction logic (splash timing, sticky stack, drag carousels, Explore panning, gallery modal).
- `<sc-for>` is a loop and `<sc-if>` a conditional.
- `<x-import component-from-global-scope="SW1.Logo">` is the SW1 logo from `design-system/components`.
- In each script, `window.innerHeight < 1400` separates the live prototype from the static canvas render. Only the live branch matters for the build.

## Content

These files are a starting point for `src/content/`. They are plain data, not yet shaped like WordPress responses.

| File | Contents |
|---|---|
| `projects.json` | All 25 projects: slug, title, sector, year. |
| `project-arup.json` | Full Project details content for Arup: specs, services, body paragraphs, testimonial, 16 images. |
| `team.json` | 49 team members: name, role, photo. |
| `capabilities.json` | The 10 capabilities (slug, title, one-liner, image) plus the Capabilities page approach and method copy. |
| `about.json`, `studio.json`, `contact.json`, `join-us.json`, `sustainability.json`, `digital-future.json`, `service-design-build.json` | Page copy and lists for each page (values, certifications, jobs, testimonials, methodology, related projects and so on). |

Home page copy lives only in `boards/Main.dc.html`.

## Images

- Everything is WebP, already resized for web (hero images 1920px, galleries 1088 to 1920px, headshots 720px).
- Where the source was a video, the image is the video's first frame, as a placeholder.
- Still placeholders in the boards (grey blocks): project thumbnails other than Arup, related-project cards, the Capabilities page hero, Sustainability and Digital Future side images, Join Us testimonial photos and Instagram grid, About certification logos.
- `assets/home/capabilities-*.webp` are no longer used (Home capability cards now use `assets/capabilities/`).

## Design rules

- Mainly black, white and greys. Light grey sections are `#F7F7F7`. Brand red `#E02826` only on the intro splash and the testimonial rule.
- Headings use Regular 400. Sharp corners throughout.
- Eyebrows: 13px (12px mobile), SemiBold, uppercase, 1.5px tracking, 64% black, with a 7px solid square before the text.
- Primary button: a black block, label bottom-left, arrow bottom-right, hover `#333`.
- Page margins: 48px desktop, 16px mobile.
