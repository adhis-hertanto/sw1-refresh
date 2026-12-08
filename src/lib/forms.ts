/**
 * Contact form submission: the one place the form talks to a backend.
 *
 * With no PUBLIC_CONTACT_ENDPOINT set (the demo), submissions are simulated and succeed.
 * To connect the client's Contact Form 7, set in the environment:
 *   PUBLIC_CONTACT_ENDPOINT=https://<wp-site>/wp-json/contact-form-7/v1/contact-forms/<form id>/feedback
 *   PUBLIC_CONTACT_FORM_ID=<form id>
 * and make sure CF7_FIELDS below matches the field names in the CF7 form.
 */

export interface ContactPayload {
  name: string;
  email: string;
  company: string;
  message: string;
}

export type ContactResult =
  | { ok: true }
  | { ok: false; message?: string; fieldErrors?: Partial<Record<keyof ContactPayload, string>> };

/** Our field names mapped to the Contact Form 7 form's field names. */
const CF7_FIELDS: Record<keyof ContactPayload, string> = {
  name: 'your-name',
  email: 'your-email',
  company: 'your-company',
  message: 'your-message',
};

interface CF7Response {
  status: 'mail_sent' | 'validation_failed' | 'mail_failed' | 'spam' | 'aborted';
  message: string;
  invalid_fields?: { field: string; message: string }[];
}

const endpoint: string | undefined = import.meta.env.PUBLIC_CONTACT_ENDPOINT;
const formId: string | undefined = import.meta.env.PUBLIC_CONTACT_FORM_ID;

export async function submitContact(payload: ContactPayload): Promise<ContactResult> {
  if (!endpoint) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    return { ok: true };
  }

  const body = new FormData();
  body.set('_wpcf7_unit_tag', `wpcf7-f${formId ?? '0'}-o1`);
  for (const [key, field] of Object.entries(CF7_FIELDS) as [keyof ContactPayload, string][]) {
    body.set(field, payload[key]);
  }

  try {
    const response = await fetch(endpoint, { method: 'POST', body });
    const result = (await response.json()) as CF7Response;
    if (result.status === 'mail_sent') return { ok: true };

    const fieldErrors: Partial<Record<keyof ContactPayload, string>> = {};
    for (const invalid of result.invalid_fields ?? []) {
      const key = (Object.keys(CF7_FIELDS) as (keyof ContactPayload)[]).find(
        (k) => CF7_FIELDS[k] === invalid.field,
      );
      if (key) fieldErrors[key] = invalid.message;
    }
    return { ok: false, message: result.message, fieldErrors };
  } catch {
    return { ok: false };
  }
}
