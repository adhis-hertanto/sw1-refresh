/**
 * Content types.
 *
 * Two layers:
 *  1. WP*      The raw shapes WordPress's REST API returns (id, slug, title.rendered,
 *              featured image, custom fields under `acf`). src/content/*.json mirrors these.
 *  2. Domain   The clean shapes pages and components use (Project, Service, ...).
 *
 * src/lib/content.ts is the only place that reads WP* data and maps it to domain types,
 * so moving from local JSON to the live WordPress API changes that one file.
 */

/* ===========================================================================
 * Domain types (used by pages and components)
 * ========================================================================= */

/** An image with its intrinsic size. `null` wherever the image isn't supplied yet. */
export interface Media {
  src: string;
  width: number;
  height: number;
  alt: string;
}

/** A link whose destination may not exist yet (href null = render as plain text). */
export interface NavLink {
  label: string;
  href: string | null;
}

export interface SpecRow {
  label: string;
  value: string;
}

export interface Testimonial {
  quote: string;
  name: string;
  role: string;
}

export interface ProjectSummary {
  id: number;
  slug: string;
  title: string;
  sector: string;
  year: number;
  thumbnail: Media | null;
}

export interface Project extends ProjectSummary {
  /** Long name, e.g. "Arup Kuala Lumpur Office" (hero subtitle, gallery title). */
  fullTitle: string;
  specs: SpecRow[];
  services: string[];
  /** Body paragraphs as HTML strings. */
  body: string[];
  testimonial: { quote: string; attribution: string } | null;
  gallery: Media[];
}

export interface Service {
  id: number;
  slug: string;
  title: string;
  oneLiner: string;
  /** Card / panel image (Capabilities stack, Home capability row). */
  image: Media | null;
  hero: Media | null;
  /** Large lead statement in the overview. */
  intro: string | null;
  overview: string[];
  gallery: Media[];
  methodology: string[];
  related: ProjectSummary[];
}

export interface TeamMember {
  id: number;
  slug: string;
  name: string;
  role: string;
  bio: string;
  photo: Media | null;
}

export interface Post {
  id: number;
  slug: string;
  title: string;
  date: string;
  excerpt: string;
  /** Full body as HTML. */
  content: string;
  featuredImage: Media | null;
  categories: string[];
}

export interface Job {
  id: number;
  slug: string;
  title: string;
  href: string | null;
  linkLabel: string;
}

/* ---------------------------------------------------------------------------
 * Global settings (header, menu, footer)
 * ------------------------------------------------------------------------- */

export interface SiteSettings {
  name: string;
  email: string;
  phone: { display: string; href: string };
  address: string[];
  footerHeading: string;
  copyright: string;
  navGroups: { heading: string; items: NavLink[] }[];
  socials: { label: string; network: 'linkedin' | 'instagram'; href: string | null }[];
}

/* ---------------------------------------------------------------------------
 * Pages (copy that belongs to a single page)
 * ------------------------------------------------------------------------- */

export interface ImpactRow {
  figure: string;
  text: string;
}

export interface FeatureBlock {
  heading: string;
  /** Paragraphs as HTML strings. */
  paragraphs: string[];
  list: string[];
  closing: string | null;
  image: Media | null;
}

export interface Certification {
  title: string;
  logo: Media | null;
  /** Placeholder label shown until the logo is supplied, e.g. "DNV". */
  logoLabel: string;
  points: string[];
  documents: NavLink[];
}

export interface HomePage {
  hero: { title: string; image: Media | null };
  projects: { heading: string; body: string; cta: NavLink; images: Media[] };
  whoWeAre: {
    eyebrow: string;
    heading: string;
    cards: { label: string; href: string | null; image: Media | null }[];
  };
  capabilities: { eyebrow: string; heading: string };
}

export interface AboutPage {
  title: string;
  hero: Media | null;
  storyEyebrow: string;
  intro: string;
  story: string[];
  founder: Media | null;
  valuesEyebrow: string;
  valuesHeading: string;
  values: { title: string; body: string }[];
  certificationsEyebrow: string;
  certificationsHeading: string;
  certificationsIntro: string;
  certifications: Certification[];
}

export interface StudioPage {
  title: string;
  hero: Media | null;
  eyebrow: string;
  lead: string;
  sub: string;
}

export interface ContactPage {
  title: string;
  intro: string;
  enquiriesHeading: string;
  addressHeading: string;
  formHeading: string;
  form: {
    fields: { name: string; label: string; optional: boolean }[];
    submitLabel: string;
    messages: {
      required: string;
      email: string;
      success: { heading: string; body: string };
      error: string;
    };
  };
}

export interface JoinUsPage {
  title: string;
  hero: Media | null;
  intro: string;
  image: Media | null;
  culture: {
    eyebrow: string;
    heading: string;
    paragraphs: string[];
    gallery: Media[];
    findHeading: string;
    find: string[];
  };
  testimonials: { eyebrow: string; items: Testimonial[] };
  social: { eyebrow: string; heading: string; handle: string; href: string | null; posts: (Media | null)[] };
  jobs: { eyebrow: string; heading: string; intro: string; termsHeading: string; terms: string };
}

/** Sustainability and Futurescape share one structure. */
export interface TopicPage {
  title: string;
  hero: Media | null;
  eyebrow: string;
  intro: string;
  overview: string[];
  gallery: (Media | null)[];
  features: FeatureBlock[];
  impact: { eyebrow: string; heading: string; rows: ImpactRow[] } | null;
  related: { eyebrow: string; heading: string; projects: ProjectSummary[] } | null;
}

export interface CapabilitiesPage {
  title: string;
  hero: Media | null;
  approach: { eyebrow: string; heading: string; body: string };
  methodology: { eyebrow: string; body: string };
}

export interface ServiceTemplateCopy {
  overviewEyebrow: string;
  methodologyEyebrow: string;
  methodologyHeading: string;
  relatedEyebrow: string;
  relatedHeading: string;
}

export interface PageMap {
  home: HomePage;
  about: AboutPage;
  studio: StudioPage;
  contact: ContactPage;
  'join-us': JoinUsPage;
  sustainability: TopicPage;
  futurescape: TopicPage;
  capabilities: CapabilitiesPage;
  'service-template': ServiceTemplateCopy;
}

export type PageSlug = keyof PageMap;

/* ===========================================================================
 * WordPress REST shapes (what src/content/*.json mirrors)
 * ========================================================================= */

export interface WPRendered {
  rendered: string;
}

/** ACF image field (array return format). width/height may be omitted for local files. */
export interface WPMediaRef {
  id?: number;
  url: string;
  alt?: string;
  width?: number;
  height?: number;
}

export interface WPSettings {
  id: number;
  slug: string;
  title: WPRendered;
  acf: {
    email: string;
    phone_display: string;
    phone_href: string;
    address: string[];
    footer_heading: string;
    copyright: string;
    nav_groups: { heading: string; items: { label: string; url: string | null }[] }[];
    socials: { label: string; network: 'linkedin' | 'instagram'; url: string | null }[];
  };
}
