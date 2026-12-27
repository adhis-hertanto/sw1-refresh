/**
 * Form submission: the one place the site's forms (contact, job application) talk to a backend.
 *
 * With no endpoint set (the demo), submissions are simulated and succeed: nothing is sent anywhere.
 * To connect the client's Contact Form 7, set in the environment, per form:
 *   PUBLIC_CONTACT_ENDPOINT=https://<wp-site>/wp-json/contact-form-7/v1/contact-forms/<form id>/feedback
 *   PUBLIC_CONTACT_FORM_ID=<form id>
 *   PUBLIC_APPLICATION_ENDPOINT / PUBLIC_APPLICATION_FORM_ID (the same, for the job application form)
 * and make sure `fields` below matches the field names in the CF7 form.
 */

export type FormKind = 'contact' | 'application';

export type FormResult = { ok: true } | { ok: false; fieldErrors?: Record<string, string> };

interface FormConfig {
  endpoint: string | undefined;
  formId: string | undefined;
  /** Our field names mapped to the Contact Form 7 form's field names. */
  fields: Record<string, string>;
}

const FORMS: Record<FormKind, FormConfig> = {
  contact: {
    endpoint: import.meta.env.PUBLIC_CONTACT_ENDPOINT,
    formId: import.meta.env.PUBLIC_CONTACT_FORM_ID,
    fields: { name: 'your-name', email: 'your-email', company: 'your-company', message: 'your-message' },
  },
  application: {
    endpoint: import.meta.env.PUBLIC_APPLICATION_ENDPOINT,
    formId: import.meta.env.PUBLIC_APPLICATION_FORM_ID,
    fields: {
      position: 'job-position',
      resume: 'resume',
      first_name: 'first-name',
      last_name: 'last-name',
      email: 'your-email',
      phone: 'your-phone',
      portfolio_url: 'portfolio-url',
      linkedin_url: 'linkedin-url',
      notice_period: 'notice-period',
      expected_salary: 'expected-salary',
      consent: 'consent',
    },
  },
};

interface CF7Response {
  status: 'mail_sent' | 'validation_failed' | 'mail_failed' | 'spam' | 'aborted';
  message: string;
  invalid_fields?: { field: string; message: string }[];
}

/** Sends a form's values (keyed by our field names). Empty file fields are left out. */
export async function submitForm(kind: FormKind, values: FormData): Promise<FormResult> {
  const { endpoint, formId, fields } = FORMS[kind];
  if (!endpoint) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    return { ok: true };
  }

  const body = new FormData();
  body.set('_wpcf7_unit_tag', `wpcf7-f${formId ?? '0'}-o1`);
  for (const [name, field] of Object.entries(fields)) {
    const value = values.get(name);
    if (value instanceof File) {
      if (value.size > 0) body.set(field, value);
    } else {
      body.set(field, value?.trim() ?? '');
    }
  }

  try {
    const response = await fetch(endpoint, { method: 'POST', body });
    const result = (await response.json()) as CF7Response;
    if (result.status === 'mail_sent') return { ok: true };

    const fieldErrors: Record<string, string> = {};
    for (const invalid of result.invalid_fields ?? []) {
      const name = Object.keys(fields).find((key) => fields[key] === invalid.field);
      if (name) fieldErrors[name] = invalid.message;
    }
    return { ok: false, fieldErrors };
  } catch {
    return { ok: false };
  }
}
