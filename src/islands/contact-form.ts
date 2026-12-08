/**
 * Contact form island: behaviour for [data-contact] (see components/sections/ContactForm.astro).
 *
 * - Takes over validation from the browser (novalidate): required fields and email format, with
 *   the messages from the form's data attributes shown in each field's [data-field-error] and
 *   flagged with aria-invalid + data-invalid.
 * - Validates every field on submit and focuses the first invalid one. After the first submit a
 *   field is validated again when it loses focus, and an invalid field is re-checked as you type.
 * - While submitContact runs the button is disabled and the form is aria-busy. On success the form
 *   is replaced by the success panel, which receives focus; on failure the error message is shown
 *   (and any per-field errors the server returned).
 * - Without JavaScript the form stays a plain POST form with native validation.
 */
import { submitContact, type ContactPayload } from '@/lib/forms';

type FieldName = keyof ContactPayload;
type Control = HTMLInputElement | HTMLTextAreaElement;

const FIELDS: FieldName[] = ['name', 'email', 'company', 'message'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getControl(form: HTMLFormElement, name: FieldName): Control | null {
  const control = form.elements.namedItem(name);
  return control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement ? control : null;
}

function setError(control: Control, message: string): void {
  const wrapper = control.closest<HTMLElement>('[data-field]');
  const output = wrapper?.querySelector<HTMLElement>('[data-field-error]');
  if (!wrapper || !output) return;
  output.textContent = message;
  if (message) {
    wrapper.setAttribute('data-invalid', '');
    control.setAttribute('aria-invalid', 'true');
  } else {
    wrapper.removeAttribute('data-invalid');
    control.removeAttribute('aria-invalid');
  }
}

function setUpForm(root: HTMLElement): void {
  if (root.dataset.contactReady) return;
  const form = root.querySelector<HTMLFormElement>('[data-contact-form]');
  const success = root.querySelector<HTMLElement>('[data-contact-success]');
  const submit = root.querySelector<HTMLButtonElement>('[data-contact-submit]');
  const failure = root.querySelector<HTMLElement>('[data-form-error]');
  if (!form || !success || !submit || !failure) return;
  root.dataset.contactReady = 'true';
  form.noValidate = true;

  const messages = {
    required: form.dataset.messageRequired ?? '',
    email: form.dataset.messageEmail ?? '',
    error: form.dataset.messageError ?? '',
  };
  let submitted = false;

  /** Returns the error message for one field ('' when valid). */
  const check = (control: Control): string => {
    const value = control.value.trim();
    if (control.required && value === '') return messages.required;
    if (control.type === 'email' && value !== '' && !EMAIL.test(value)) return messages.email;
    return '';
  };

  const validate = (control: Control): boolean => {
    const message = check(control);
    setError(control, message);
    return message === '';
  };

  const controls = FIELDS.flatMap((name) => getControl(form, name) ?? []);

  form.addEventListener('focusout', (event) => {
    if (submitted && event.target instanceof HTMLElement && controls.includes(event.target as Control)) {
      validate(event.target as Control);
    }
  });

  form.addEventListener('input', (event) => {
    const target = event.target as Control;
    if (submitted && controls.includes(target) && target.hasAttribute('aria-invalid')) validate(target);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    submitted = true;
    failure.textContent = '';

    const invalid = controls.filter((control) => !validate(control));
    if (invalid[0]) {
      invalid[0].focus();
      return;
    }

    const payload = Object.fromEntries(
      FIELDS.map((name) => [name, getControl(form, name)?.value.trim() ?? '']),
    ) as unknown as ContactPayload;

    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    const result = await submitContact(payload);
    form.removeAttribute('aria-busy');

    if (result.ok) {
      form.hidden = true;
      success.hidden = false;
      success.focus();
      return;
    }

    submit.disabled = false;
    failure.textContent = messages.error;
    const serverErrors = FIELDS.flatMap((name) => {
      const message = result.fieldErrors?.[name];
      const control = getControl(form, name);
      if (!message || !control) return [];
      setError(control, message);
      return [control];
    });
    serverErrors[0]?.focus();
  });
}

export function initContactForms(): void {
  document.querySelectorAll<HTMLElement>('[data-contact]').forEach(setUpForm);
}
