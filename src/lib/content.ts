/**
 * Content layer: the only way pages and components get content.
 *
 * Today every function reads local JSON in src/content/, which is shaped like
 * WordPress REST API responses (see WP* types in ./types.ts). To switch to the
 * client's headless WordPress, replace the `read*` helpers below with fetch calls
 * (e.g. `fetch(`${WP_API}/wp/v2/project?per_page=100`).then((r) => r.json())`);
 * the mapping functions and every page stay as they are.
 *
 * Function                    Future WordPress source
 * --------------------------  ------------------------------------------------------
 * getProjects / getProject    /wp/v2/project (custom post type "projects", ACF)
 * getRelatedProjects          derived from the ordered projects list
 * getServices / getService    /wp/v2/service (custom post type "services", ACF)
 * getTeam                     /wp/v2/awsm_team_member (AWSM Team plugin, ACF)
 * getPosts / getPost          /wp/v2/posts?categories=<insights id>&_embed
 * getJobs                     /wp/v2/job (custom post type "jobs", ACF)
 * getPage                     /wp/v2/pages?slug=<slug> (ACF field group per page)
 * getSiteSettings             ACF options page (e.g. /acf/v3/options/options)
 * Gallery images (ACF)        Modula galleries where the client manages them there
 */
import type {
  ArticleBlock,
  Certification,
  FeatureBlock,
  HomePage,
  Job,
  Media,
  PageMap,
  PageSlug,
  Post,
  Project,
  ProjectSummary,
  Service,
  SiteSettings,
  TeamMember,
  TopicPage,
  WPAnyPage,
  WPBlogPost,
  WPFeatureBlock,
  WPJob,
  WPMediaRef,
  WPPage,
  WPPageAcfMap,
  WPProject,
  WPService,
  WPSettings,
  WPTeamMember,
  WPTopicAcf,
} from './types';
import jobsJson from '@/content/jobs.json';
import mediaSizes from '@/content/media.json';
import pagesJson from '@/content/pages.json';
import postsJson from '@/content/posts.json';
import projectsJson from '@/content/projects.json';
import servicesJson from '@/content/services.json';
import settings from '@/content/settings.json';
import teamJson from '@/content/team.json';

/* ---------------------------------------------------------------------------
 * Read helpers: the only functions that touch the data source.
 * ------------------------------------------------------------------------- */

async function readProjects(): Promise<WPProject[]> {
  return projectsJson as WPProject[];
}

async function readServices(): Promise<WPService[]> {
  return servicesJson as WPService[];
}

async function readTeam(): Promise<WPTeamMember[]> {
  return teamJson as WPTeamMember[];
}

async function readPosts(): Promise<WPBlogPost[]> {
  return postsJson as WPBlogPost[];
}

async function readJobs(): Promise<WPJob[]> {
  return jobsJson as WPJob[];
}

async function readPage<K extends PageSlug>(slug: K): Promise<WPPage<K> | undefined> {
  return (pagesJson as WPAnyPage[]).find((page) => page.slug === slug) as WPPage<K> | undefined;
}

async function readSettings(): Promise<WPSettings> {
  return settings as WPSettings;
}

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
  const media: Media = {
    src: ref.url,
    width: size.width,
    height: size.height,
    alt: ref.alt ?? fallbackAlt,
  };
  if (ref.video) media.video = ref.video;
  return media;
}

/** Maps a list of image references, dropping any that cannot be resolved. */
function toMediaList(refs: WPMediaRef[]): Media[] {
  return refs.flatMap((ref) => toMedia(ref) ?? []);
}

/* ---------------------------------------------------------------------------
 * Projects
 * ------------------------------------------------------------------------- */

/** Extracts the inner HTML of each <p> in a WordPress rendered body. */
function paragraphsFromHtml(html: string): string[] {
  return Array.from(html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g), (match) => (match[1] ?? '').trim());
}

function toProjectSummary(post: WPProject): ProjectSummary {
  return {
    id: post.id,
    slug: post.slug,
    title: post.title.rendered,
    sector: post.acf.sector,
    year: post.acf.year,
    thumbnail: toMedia(post.acf.thumbnail, post.acf.full_title || post.title.rendered),    photos: toMediaList(post.acf.gallery)
      .map((photo) => photo.src)
      .filter((src) => src !== post.acf.thumbnail?.url && src !== post.acf.thumbnail_of),
    hero: toMediaList(post.acf.gallery)[0]?.src ?? null,
  };
}

/** Names a project gives a capability that differ from the capability's own title. */
const capabilityAliases: Record<string, string> = { 'digital solutions': 'digital' };

/** The page of the capability with this name (case and hyphens aside), or null. */
function capabilityHref(label: string): string | null {
  const plain = (name: string) => name.toLowerCase().replace(/-/g, ' ').trim();
  const name = capabilityAliases[plain(label)] ?? plain(label);
  const service = (servicesJson as WPService[]).find((item) => plain(item.title.rendered) === name);
  return service ? `/capabilities/${service.slug}` : null;
}

function toProject(post: WPProject): Project {
  const { acf } = post;
  return {
    ...toProjectSummary(post),
    fullTitle: acf.full_title || post.title.rendered,
    specs: acf.specs,
    services: acf.services.map((label) => ({ label, href: capabilityHref(label) })),
    body: paragraphsFromHtml(post.content.rendered),
    testimonial: acf.testimonial,
    gallery: toMediaList(acf.gallery),
  };
}

export async function getProjects(): Promise<ProjectSummary[]> {
  return (await readProjects()).map(toProjectSummary);
}

export async function getProject(slug: string): Promise<Project | undefined> {
  const post = (await readProjects()).find((item) => item.slug === slug);
  return post ? toProject(post) : undefined;
}

/** The `count` projects that follow `slug` in list order, wrapping from the last to the first. */
export async function getRelatedProjects(slug: string, count = 3): Promise<ProjectSummary[]> {
  const projects = await getProjects();
  const index = projects.findIndex((project) => project.slug === slug);
  if (index === -1) throw new Error(`Unknown project: ${slug}`);
  const following = [...projects.slice(index + 1), ...projects.slice(0, index)];
  return following.slice(0, count);
}

/** Resolves project slugs (ACF relationship values) to summaries, keeping order. */
async function resolveProjects(slugs: string[]): Promise<ProjectSummary[]> {
  const projects = await getProjects();
  return slugs.flatMap((slug) => projects.find((project) => project.slug === slug) ?? []);
}

/* ---------------------------------------------------------------------------
 * Services (capabilities)
 * ------------------------------------------------------------------------- */

async function toService(post: WPService): Promise<Service> {
  const { acf } = post;
  return {
    id: post.id,
    slug: post.slug,
    title: post.title.rendered,
    pageTitle: acf.page_title || post.title.rendered,
    oneLiner: acf.one_liner,
    hero: toMedia(acf.hero),
    intro: acf.intro,
    overview: acf.overview,
    gallery: acf.gallery.map((ref) => toMedia(ref)),
    methodology: acf.methodology,
    related: await resolveProjects(acf.related_projects),
  };
}

export async function getServices(): Promise<Service[]> {
  return Promise.all((await readServices()).map(toService));
}

export async function getService(slug: string): Promise<Service | undefined> {
  const post = (await readServices()).find((item) => item.slug === slug);
  return post ? toService(post) : undefined;
}

/* ---------------------------------------------------------------------------
 * Team
 * ------------------------------------------------------------------------- */

export async function getTeam(): Promise<TeamMember[]> {
  return (await readTeam()).map((post) => ({
    id: post.id,
    slug: post.slug,
    name: post.title.rendered,
    role: post.acf.role,
    bio: post.acf.bio,
    photo: toMedia(post.acf.photo, post.title.rendered),
  }));
}

/* ---------------------------------------------------------------------------
 * Blog posts (Insights). WordPress: /wp/v2/posts?categories=<insights id>&_embed
 * ------------------------------------------------------------------------- */

/** Splits a WordPress rendered body into paragraphs and images, in reading order. */
function articleBlocks(html: string): ArticleBlock[] {
  return Array.from(html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>|<img\b[^>]*>/g)).flatMap((match): ArticleBlock[] => {
    if (match[1] !== undefined) return [{ type: 'text', html: match[1].trim() }];
    const src = /\bsrc="([^"]+)"/.exec(match[0])?.[1];
    const alt = /\balt="([^"]*)"/.exec(match[0])?.[1];
    const media = toMedia(src ? { url: src, ...(alt !== undefined && { alt }) } : null);
    return media ? [{ type: 'image', media }] : [];
  });
}

function toPost(post: WPBlogPost): Post {
  const embedded = post._embedded;
  const featured = embedded?.['wp:featuredmedia']?.[0];
  const published = new Date(post.date);
  return {
    id: post.id,
    slug: post.slug,
    title: post.title.rendered,
    date: post.date,
    dateLabel:
      post.acf.date_label ||
      (post.date
        ? published.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
        : ''),
    excerpt: post.excerpt.rendered.replace(/<[^>]+>/g, '').trim(),
    content: post.content.rendered,
    body: articleBlocks(post.content.rendered),
    featuredImage: featured
      ? toMedia({
          url: featured.source_url,
          alt: featured.alt_text,
          ...featured.media_details,
        })
      : null,
    categories: embedded?.['wp:term']?.[0]?.map((term) => term.name) ?? [],
    relatedSlugs: post.acf.related_posts,
  };
}

export async function getPosts(): Promise<Post[]> {
  return (await readPosts()).map(toPost);
}

export async function getPost(slug: string): Promise<Post | undefined> {
  const post = (await readPosts()).find((item) => item.slug === slug);
  return post ? toPost(post) : undefined;
}

/** Resolves a post's related slugs to posts, keeping order. */
export async function getRelatedPosts(post: Post): Promise<Post[]> {
  const posts = await getPosts();
  return post.relatedSlugs.flatMap((slug) => posts.find((item) => item.slug === slug) ?? []);
}

/* ---------------------------------------------------------------------------
 * Jobs
 * ------------------------------------------------------------------------- */

export async function getJobs(): Promise<Job[]> {
  return (await readJobs()).map((post) => ({
    id: post.id,
    slug: post.slug,
    title: post.title.rendered,
    href: `/join-us/${post.slug}`,
    location: post.acf.location,
    sections: post.acf.sections,
  }));
}

/* ---------------------------------------------------------------------------
 * Pages. WordPress: /wp/v2/pages?slug=<slug>, copy in the page's ACF field group.
 * ------------------------------------------------------------------------- */

function toFeatureBlock(block: WPFeatureBlock): FeatureBlock {
  return {
    heading: block.heading,
    paragraphs: block.paragraphs,
    list: block.list,
    closing: block.closing,
    image: toMedia(block.image),
  };
}

async function toTopicPage(acf: WPTopicAcf): Promise<TopicPage> {
  return {
    title: acf.hero_title,
    hero: toMedia(acf.hero_image),
    tagline: acf.hero_tagline,
    introEyebrow: orNull(acf.intro_eyebrow),
    intro: acf.intro,
    gallery: acf.gallery.map((ref) => toMedia(ref)),
    features: acf.features.map(toFeatureBlock),
    impact: acf.impact,
    related: acf.related
      ? {
          heading: acf.related.heading,
          projects: await resolveProjects(acf.related.projects),
        }
      : null,
  };
}

/** The hero image or video of the page a Home Who we are card links to. */
function heroOf(url: string | null): Media | null {
  const slug = url?.replace(/^\/|\/$/g, '') ?? '';
  const page = (pagesJson as WPAnyPage[]).find((item) => item.slug === slug);
  return page && 'hero_image' in page.acf ? toMedia(page.acf.hero_image) : null;
}

type PageMapper<K extends PageSlug> = (acf: WPPageAcfMap[K]) => PageMap[K] | Promise<PageMap[K]>;

const pageMappers: { [K in PageSlug]: PageMapper<K> } = {
  home: (acf): HomePage => ({
    hero: { title: acf.hero_title, image: toMedia(acf.hero_image) },
    projects: {
      heading: acf.projects_heading,
      body: acf.projects_body,
      film: orNull(acf.projects_film),
      cta: { label: acf.projects_cta_label, href: acf.projects_cta_url },
    },
    whoWeAre: {
      heading: acf.who_heading,
      cards: acf.who_cards.map((card) => ({
        label: card.label,
        href: card.url,
        image: heroOf(card.url),
      })),
    },
    capabilities: { heading: acf.capabilities_heading },
  }),

  about: (acf) => ({
    title: acf.hero_title,
    tagline: acf.hero_tagline,
    hero: toMedia(acf.hero_image),
    storyEyebrow: orNull(acf.story_eyebrow),
    intro: acf.intro,
    story: acf.story,
    founder: { image: toMedia(acf.founder_image), name: acf.founder_name, role: acf.founder_role },
    valuesEyebrow: acf.values_eyebrow,
    valuesHeading: acf.values_heading,
    values: acf.values,
    certificationsEyebrow: acf.certifications_eyebrow,
    certificationsHeading: acf.certifications_heading,
    certificationsIntro: acf.certifications_intro,
    certifications: acf.certifications.map((cert): Certification => ({
      title: cert.title,
      logo: toMedia(cert.logo, cert.title),
      points: cert.points,
      documents: cert.documents.map((doc) => ({
        id: doc.id,
        label: doc.label,
        pages: doc.pages.map((page) => toMedia(page)).filter((page) => page !== null),
      })),
    })),
  }),

  studio: (acf) => ({
    title: acf.hero_title,
    hero: toMedia(acf.hero_image),
    tagline: acf.hero_tagline,
    introEyebrow: orNull(acf.intro_eyebrow),
    intro: acf.intro,
  }),

  contact: (acf) => ({
    title: acf.hero_title,
    intro: acf.intro,
    enquiriesHeading: acf.enquiries_heading,
    addressHeading: acf.address_heading,
    formHeading: acf.form_heading,
    form: {
      fields: acf.form_fields,
      submitLabel: acf.submit_label,
      messages: {
        required: acf.message_required,
        email: acf.message_email,
        success: { heading: acf.message_success_heading, body: acf.message_success_body },
        error: acf.message_error,
      },
    },
  }),

  'join-us': (acf) => ({
    title: acf.hero_title,
    hero: toMedia(acf.hero_image),
    photo: toMedia(acf.stage_image),
    intro: acf.intro,
    photos: toMediaList(acf.intro_gallery),
    culture: {
      eyebrow: acf.culture_eyebrow,
      paragraphs: acf.culture_paragraphs,
      image: toMedia(acf.culture_image),
      photos: toMediaList(acf.culture_gallery),
      findHeading: acf.find_heading,
      find: acf.find,
      commitment: { heading: acf.commitment_heading, lead: acf.commitment_lead, body: acf.commitment_body },
    },
    testimonials: {
      eyebrow: orNull(acf.testimonials_eyebrow),
      items: acf.testimonials.map((item) => ({ ...item, photo: toMedia(item.photo) })),
    },
    social: {
      handle: acf.social_handle,
      href: acf.social_url,
      posts: acf.social_posts.map((ref) => toMedia(ref)),
    },
    jobs: { heading: acf.jobs_heading, intro: acf.jobs_intro },
  }),

  sustainability: toTopicPage,
  futurescape: toTopicPage,

  capabilities: (acf) => ({
    title: acf.hero_title,
    approachImage: toMedia(acf.approach_image),
    approach: { heading: acf.approach_heading, lead: acf.approach_lead, body: acf.approach_body },
    methodology: { heading: acf.methodology_heading, body: acf.methodology_body },
  }),

  insights: (acf) => ({
    title: acf.hero_title,
    hero: toMedia(acf.hero_image),
    backLabel: acf.back_label,
    relatedHeading: acf.related_heading,
  }),

  'job-application': (acf) => ({
    title: acf.heading,
    eyebrow: acf.eyebrow,
    applyLabel: acf.apply_label,
    backLabel: acf.back_label,
    form: {
      groups: acf.form_groups,
      consent: {
        heading: acf.consent_heading,
        text: acf.consent_text,
      },
      submitLabel: acf.submit_label,
      messages: {
        required: acf.message_required,
        email: acf.message_email,
        file: acf.message_file,
        consent: acf.message_consent,
        success: { heading: acf.message_success_heading, body: acf.message_success_body },
        error: acf.message_error,
      },
    },
  }),

  'service-template': (acf) => ({
    overviewEyebrow: orNull(acf.overview_eyebrow),
    methodologyEyebrow: orNull(acf.methodology_eyebrow),
    methodologyHeading: acf.methodology_heading,
    relatedHeading: acf.related_heading,
  }),
};

export async function getPage<K extends PageSlug>(slug: K): Promise<PageMap[K]> {
  const page = await readPage(slug);
  if (!page) throw new Error(`Unknown page: ${slug}`);
  const mapPage = pageMappers[slug] as PageMapper<K>;
  return mapPage(page.acf as WPPageAcfMap[K]);
}

/** Empty strings from WordPress fields become null, so components can omit the element. */
const orNull = (value: string): string | null => value || null;

/* ---------------------------------------------------------------------------
 * Site settings (header, menu, footer). WordPress: an ACF options page.
 * ------------------------------------------------------------------------- */

export async function getSiteSettings(): Promise<SiteSettings> {
  const { acf, title } = await readSettings();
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
