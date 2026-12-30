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
  /** Looping background video; the image is its poster and fallback. */
  video?: string;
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
  photo: Media | null;
}

export interface ProjectSummary {
  id: number;
  slug: string;
  title: string;
  sector: string;
  year: number;
  thumbnail: Media | null;
  /** The case study's other photos (URLs), shown one after another while a card is hovered. */
  photos: string[];
  /** The image its page opens on (URL). */
  hero: string | null;
}

export interface Project extends ProjectSummary {
  /** Long name, e.g. "Arup Kuala Lumpur Office" (hero subtitle, gallery title). */
  fullTitle: string;
  specs: SpecRow[];
  /** `href` is the page of the capability; null when there is none by that name. */
  services: { label: string; href: string | null }[];
  /** Body paragraphs as HTML strings. */
  body: string[];
  testimonial: { quote: string; attribution: string } | null;
  gallery: Media[];
}

export interface Service {
  id: number;
  slug: string;
  /** Name in menus, lists and links. */
  title: string;
  /** Name on its own page, where that differs (Digital is "SW1 X+" there). */
  pageTitle: string;
  oneLiner: string;
  hero: Media | null;
  /** Large lead statement in the overview. */
  intro: string | null;
  overview: string[];
  gallery: (Media | null)[];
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

/** One block of an article body, in reading order. */
export type ArticleBlock = { type: 'text'; html: string } | { type: 'image'; media: Media };

export interface Post {
  id: number;
  slug: string;
  title: string;
  date: string;
  /** Date as shown on cards and the article ("Month 2026"), empty when the post has none. */
  dateLabel: string;
  excerpt: string;
  /** Full body as HTML. Empty for a post that is only a card (no article page). */
  content: string;
  /** The body split into paragraphs and images. Empty when there is no article. */
  body: ArticleBlock[];
  featuredImage: Media | null;
  categories: string[];
  /** Slugs of related posts, in display order. */
  relatedSlugs: string[];
}

export interface Job {
  id: number;
  slug: string;
  title: string;
  /** The role's own page. */
  href: string;
  location: string;
  /** The parts of the job description, in order: a text, a bullet list or both. */
  sections: JobSection[];
}

export interface JobSection {
  heading: string;
  text: string | null;
  list: string[];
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

/** A certificate shown in a modal: its pages as images. */
export interface CertificateDocument {
  id: string;
  label: string;
  pages: Media[];
}

export interface Certification {
  title: string;
  logo: Media | null;
  points: string[];
  documents: CertificateDocument[];
}

export interface HomePage {
  hero: { title: string; image: Media | null };
  /** film: URL of the video with sound that Play Video opens. */
  projects: { heading: string; body: string; film: string | null; cta: NavLink };
  whoWeAre: {
    heading: string;
    /** image: the hero image or video of the linked page. */
    cards: { label: string; href: string | null; image: Media | null }[];
  };
  capabilities: { heading: string };
}

export interface AboutPage {
  title: string;
  tagline: string;
  hero: Media | null;
  storyEyebrow: string | null;
  intro: string;
  story: string[];
  founder: { image: Media | null; name: string; role: string };
  /** Headings may hold a "\n" where the desktop board breaks the line. */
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
  tagline: string;
  introEyebrow: string | null;
  intro: string;
}

export interface FormFieldCopy {
  name: string;
  label: string;
  optional: boolean;
  placeholder?: string;
}

export interface FormMessages {
  required: string;
  email: string;
  /** Wrong type of file. */
  file?: string;
  /** Consent was not given. */
  consent?: string;
  success: { heading: string; body: string };
  error: string;
}

export interface ContactPage {
  title: string;
  intro: string;
  enquiriesHeading: string;
  addressHeading: string;
  formHeading: string;
  form: {
    fields: FormFieldCopy[];
    submitLabel: string;
    messages: FormMessages;
  };
}

/** Copy the job pages share: the summary card, the application form and its messages. */
export interface JobApplicationPage {
  title: string;
  eyebrow: string;
  applyLabel: string;
  backLabel: string;
  form: {
    groups: { heading: string; fields: FormFieldCopy[] }[];
    consent: { heading: string; text: string };
    submitLabel: string;
    messages: FormMessages;
  };
}

export interface JoinUsPage {
  title: string;
  hero: Media | null;
  /** The photo under the intro when nothing moves (reduced motion). */
  photo: Media | null;
  /** The intro, one string per paragraph. */
  intro: string[];
  /** Photos of life at the company that float past the intro. */
  photos: Media[];
  culture: {
    eyebrow: string;
    /** The first is the heading, the others the body text. */
    paragraphs: string[];
    image: Media | null;
    /** Photos the image changes to, one after another. */
    photos: Media[];
    findHeading: string;
    find: string[];
    commitment: { heading: string; lead: string; body: string };
  };
  testimonials: { eyebrow: string | null; items: Testimonial[] };
  social: {
    handle: string;
    href: string | null;
    posts: (Media | null)[];
  };
  jobs: { heading: string; intro: string };
}

/** Sustainability and Futurescape share one structure. */
export interface TopicPage {
  title: string;
  hero: Media | null;
  tagline: string;
  introEyebrow: string | null;
  intro: string;
  gallery: (Media | null)[];
  features: FeatureBlock[];
  impact: { eyebrow: string | null; heading: string; rows: ImpactRow[] } | null;
  related: { heading: string; projects: ProjectSummary[] } | null;
}

export interface InsightsPage {
  title: string;
  hero: Media | null;
  backLabel: string;
  relatedHeading: string;
}

export interface CapabilitiesPage {
  title: string;
  approachImage: Media | null;
  /** `lead` is a short line in larger type between the heading and the body. */
  approach: { heading: string; lead?: string; body: string };
  methodology: { heading: string; body: string };
}

export interface ServiceTemplateCopy {
  overviewEyebrow: string | null;
  methodologyEyebrow: string | null;
  methodologyHeading: string;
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
  insights: InsightsPage;
  'job-application': JobApplicationPage;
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
  /** URL of a looping video that plays over the image. */
  video?: string;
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

/** Fields every WordPress REST entity (post, page or custom post type) carries. */
export interface WPEntity<TAcf> {
  id: number;
  slug: string;
  /** Post type: "project", "service", "awsm_team_member", "job", "page". */
  type: string;
  title: WPRendered;
  acf: TAcf;
}

/** A WP entity that is dated (custom post types). */
export interface WPDatedEntity<TAcf> extends WPEntity<TAcf> {
  date: string;
}

/** A dated WP entity with a rendered body. */
export interface WPContentEntity<TAcf> extends WPDatedEntity<TAcf> {
  content: WPRendered;
}

export interface WPProjectAcf {
  sector: string;
  year: number;
  full_title: string;
  specs: { label: string; value: string }[];
  services: string[];
  testimonial: { quote: string; attribution: string } | null;
  gallery: WPMediaRef[];
  thumbnail: WPMediaRef | null;
  /** URL of the gallery photo the thumbnail is a smaller copy of, if any: cards skip it on hover. */
  thumbnail_of?: string;
}
/** Custom post type "project". The body paragraphs live in content.rendered as <p> HTML. */
export type WPProject = WPContentEntity<WPProjectAcf>;

export interface WPServiceAcf {
  /** Title on the capability's own page; absent = the post title. */
  page_title?: string;
  one_liner: string;
  hero: WPMediaRef | null;
  intro: string | null;
  overview: string[];
  /** A null entry renders an image placeholder. */
  gallery: (WPMediaRef | null)[];
  methodology: string[];
  /** Slugs of related "project" posts (ACF relationship field). */
  related_projects: string[];
}
/** Custom post type "service". */
export type WPService = WPContentEntity<WPServiceAcf>;

export interface WPTeamMemberAcf {
  role: string;
  bio: string;
  photo: WPMediaRef | null;
}
/** Custom post type "awsm_team_member" (title.rendered is the member's name). */
export type WPTeamMember = WPDatedEntity<WPTeamMemberAcf>;

export interface WPJobAcf {
  location: string;
  sections: JobSection[];
}
/** Custom post type "job". */
export type WPJob = WPDatedEntity<WPJobAcf>;

export interface WPTerm {
  id: number;
  name: string;
  slug: string;
}

export interface WPEmbeddedMedia {
  source_url: string;
  alt_text: string;
  /** Omitted for local files: the size then comes from media.json. */
  media_details?: { width: number; height: number };
}

export interface WPPostAcf {
  /** Date as the boards show it ("Month 2026"); empty: derived from `date`. */
  date_label: string;
  /** Slugs of related posts (ACF relationship field). */
  related_posts: string[];
}

/** A blog post as returned by /wp/v2/posts?_embed. */
export interface WPBlogPost {
  id: number;
  slug: string;
  date: string;
  title: WPRendered;
  excerpt: WPRendered;
  content: WPRendered;
  categories: number[];
  featured_media: number;
  acf: WPPostAcf;
  _embedded?: {
    'wp:featuredmedia'?: WPEmbeddedMedia[];
    'wp:term'?: WPTerm[][];
  };
}

/* ---------------------------------------------------------------------------
 * Pages: one ACF field group per page (acf of /wp/v2/pages?slug=<slug>)
 * ------------------------------------------------------------------------- */

export interface WPLinkRef {
  label: string;
  url: string | null;
}

export interface WPFeatureBlock {
  heading: string;
  paragraphs: string[];
  list: string[];
  closing: string | null;
  image: WPMediaRef | null;
}

export interface WPHomeAcf {
  hero_title: string;
  hero_image: WPMediaRef | null;
  projects_heading: string;
  projects_body: string;
  projects_film: string;
  projects_cta_label: string;
  projects_cta_url: string | null;
  who_heading: string;
  who_cards: { label: string; url: string | null }[];
  capabilities_heading: string;
}

export interface WPAboutAcf {
  hero_title: string;
  hero_image: WPMediaRef | null;
  hero_tagline: string;
  story_eyebrow: string;
  intro: string;
  story: string[];
  founder_image: WPMediaRef | null;
  founder_name: string;
  founder_role: string;
  values_eyebrow: string;
  values_heading: string;
  values: { title: string; body: string }[];
  certifications_eyebrow: string;
  certifications_heading: string;
  certifications_intro: string;
  certifications: {
    title: string;
    logo: WPMediaRef | null;
    points: string[];
    documents: { id: string; label: string; pages: WPMediaRef[] }[];
  }[];
}

export interface WPStudioAcf {
  hero_title: string;
  hero_image: WPMediaRef | null;
  hero_tagline: string;
  intro_eyebrow: string;
  intro: string;
}

export interface WPContactAcf {
  hero_title: string;
  intro: string;
  enquiries_heading: string;
  address_heading: string;
  form_heading: string;
  form_fields: { name: string; label: string; optional: boolean }[];
  submit_label: string;
  message_required: string;
  message_email: string;
  message_success_heading: string;
  message_success_body: string;
  message_error: string;
}

export interface WPJobApplicationAcf {
  heading: string;
  eyebrow: string;
  apply_label: string;
  back_label: string;
  form_groups: { heading: string; fields: FormFieldCopy[] }[];
  consent_heading: string;
  consent_text: string;
  submit_label: string;
  message_required: string;
  message_email: string;
  message_file: string;
  message_consent: string;
  message_success_heading: string;
  message_success_body: string;
  message_error: string;
}

export interface WPJoinUsAcf {
  hero_title: string;
  hero_image: WPMediaRef | null;
  stage_image: WPMediaRef | null;
  intro: string[];
  intro_gallery: WPMediaRef[];
  culture_eyebrow: string;
  culture_paragraphs: string[];
  culture_image: WPMediaRef | null;
  culture_gallery: WPMediaRef[];
  find_heading: string;
  find: string[];
  commitment_heading: string;
  commitment_lead: string;
  commitment_body: string;
  testimonials_eyebrow: string;
  testimonials: { quote: string; name: string; role: string; photo: WPMediaRef | null }[];
  social_handle: string;
  social_url: string | null;
  social_posts: (WPMediaRef | null)[];
  jobs_heading: string;
  jobs_intro: string;
}

/** Shared by the Sustainability and Futurescape pages. */
export interface WPTopicAcf {
  hero_title: string;
  hero_image: WPMediaRef | null;
  hero_tagline: string;
  intro_eyebrow: string;
  intro: string;
  gallery: (WPMediaRef | null)[];
  features: WPFeatureBlock[];
  impact: { eyebrow: string; heading: string; rows: { figure: string; text: string }[] } | null;
  /** `projects` holds slugs of related "project" posts. */
  related: { heading: string; projects: string[] } | null;
}

export interface WPCapabilitiesAcf {
  hero_title: string;
  approach_image: WPMediaRef;
  approach_heading: string;
  approach_lead: string;
  approach_body: string;
  methodology_heading: string;
  methodology_body: string;
}

export interface WPInsightsAcf {
  hero_title: string;
  hero_image: WPMediaRef | null;
  back_label: string;
  related_heading: string;
}

export interface WPServiceTemplateAcf {
  overview_eyebrow: string;
  methodology_eyebrow: string;
  methodology_heading: string;
  related_heading: string;
}

export interface WPPageAcfMap {
  home: WPHomeAcf;
  about: WPAboutAcf;
  studio: WPStudioAcf;
  contact: WPContactAcf;
  'join-us': WPJoinUsAcf;
  sustainability: WPTopicAcf;
  futurescape: WPTopicAcf;
  capabilities: WPCapabilitiesAcf;
  insights: WPInsightsAcf;
  'job-application': WPJobApplicationAcf;
  'service-template': WPServiceTemplateAcf;
}

/** A WordPress page; `acf` depends on the page slug. */
export type WPPage<K extends PageSlug> = WPEntity<WPPageAcfMap[K]> & { slug: K };

/** Any page, discriminated by slug. */
export type WPAnyPage = { [K in PageSlug]: WPPage<K> }[PageSlug];
