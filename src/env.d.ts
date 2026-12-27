interface ImportMetaEnv {
  readonly PUBLIC_CONTACT_ENDPOINT?: string;
  readonly PUBLIC_CONTACT_FORM_ID?: string;
  readonly PUBLIC_APPLICATION_ENDPOINT?: string;
  readonly PUBLIC_APPLICATION_FORM_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  /** Set by BaseLayout's head script: resolves once the page has been revealed (see lib/page-ready.ts). */
  __swPageReady?: Promise<void>;
}
