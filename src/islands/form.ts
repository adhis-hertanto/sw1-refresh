/**
 * Form island: behaviour for every [data-form] (see components/ui/FormShell.astro).
 *
 * - Takes over validation from the browser (novalidate): required fields, email format, file type and a
 *   choice that has to be the right one (`data-accept-value`), with the messages from the form's data
 *   attributes shown in each field's [data-field-error] and flagged with aria-invalid + data-invalid.
 * - Validates every field on submit and focuses the first invalid one. After the first submit a
 *   field is validated again when it loses focus, and an invalid field is re-checked as you type.
 * - While submitForm runs the button is disabled and the form is aria-busy. On success the form
 *   is replaced by the success panel, which receives focus; on failure the error message is shown
 *   (and any per-field errors the server returned).
 * - Without JavaScript the form stays a plain POST form with native validation.
 */
import { submitForm, type FormKind } from '@/lib/forms';

type Control = HTMLInputElement | HTMLTextAreaElement;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const controlsOf = (field: HTMLElement): Control[] =>
  Array.from(field.querySelectorAll<Control>('input, textarea'));

function setError(field: HTMLElement, message: string): void {
  const output = field.querySelector<HTMLElement>('[data-field-error]');
  if (!output) return;
  output.textContent = message;
  field.toggleAttribute('data-invalid', message !== '');
  controlsOf(field).forEach((control) => {
    if (message) control.setAttribute('aria-invalid', 'true');
    else control.removeAttribute('aria-invalid');
  });
}

function setUpForm(root: HTMLElement): void {
  if (root.dataset.formReady) return;
  const form = root.querySelector<HTMLFormElement>('form');
  const success = root.querySelector<HTMLElement>('[data-form-success]');
  const submit = root.querySelector<HTMLButtonElement>('[data-form-submit]');
  const failure = root.querySelector<HTMLElement>('[data-form-error]');
  if (!form || !success || !submit || !failure) return;
  root.dataset.formReady = 'true';
  form.noValidate = true;

  const kind = root.dataset.form as FormKind;
  const messages = {
    required: form.dataset.messageRequired ?? '',
    email: form.dataset.messageEmail ?? '',
    file: form.dataset.messageFile ?? '',
    consent: form.dataset.messageConsent ?? '',
    error: form.dataset.messageError ?? '',
  };
  const fields = Array.from(form.querySelectorAll<HTMLElement>('[data-field]'));
  let submitted = false;

  /** Returns the error message for one field ('' when valid). */
  const check = (field: HTMLElement): string => {
    const controls = controlsOf(field);
    const [control] = controls;
    if (!control) return '';
    if (control.type === 'radio') {
      const chosen = controls.find((item) => item instanceof HTMLInputElement && item.checked)?.value;
      if (!chosen) return control.required ? messages.required : '';
      const accepted = field.dataset.acceptValue;
      return accepted && chosen !== accepted ? messages.consent : '';
    }
    const value = control.value.trim();
    if (value === '') return control.required ? messages.required : '';
    if (control.type === 'email' && !EMAIL.test(value)) return messages.email;
    if (control instanceof HTMLInputElement && control.type === 'file' && control.accept) {
      const types = control.accept.split(',').map((type) => type.trim());
      if (!types.some((type) => value.toLowerCase().endsWith(type))) return messages.file;
    }
    return '';
  };

  const validate = (field: HTMLElement): boolean => {
    const message = check(field);
    setError(field, message);
    return message === '';
  };
  const fieldOf = (target: EventTarget | null): HTMLElement | null =>
    target instanceof HTMLElement ? target.closest<HTMLElement>('[data-field]') : null;

  form.addEventListener('focusout', (event) => {
    const field = fieldOf(event.target);
    // Moving between the options of one choice is not leaving it.
    if (submitted && field && fieldOf(event.relatedTarget) !== field) validate(field);
  });

  form.addEventListener('input', (event) => {
    const field = fieldOf(event.target);
    if (submitted && field?.hasAttribute('data-invalid')) validate(field);
  });

  // A drop box shows the name of the chosen file in place of its prompt.
  fields.forEach((field) => {
    const output = field.querySelector<HTMLElement>('[data-file-name]');
    const input = field.querySelector<HTMLInputElement>('input[type="file"]');
    if (!output || !input) return;
    const prompt = Array.from(output.childNodes);
    const update = (): void => {
      const file = input.files?.[0];
      output.replaceChildren(...(file ? [file.name] : prompt));
    };
    input.addEventListener('change', update);
    update();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    submitted = true;
    failure.textContent = '';

    const [invalid] = fields.filter((field) => !validate(field));
    if (invalid) {
      controlsOf(invalid)[0]?.focus();
      return;
    }

    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    const result = await submitForm(kind, new FormData(form));
    form.removeAttribute('aria-busy');

    if (result.ok) {
      form.hidden = true;
      success.hidden = false;
      success.focus();
      return;
    }

    submit.disabled = false;
    failure.textContent = messages.error;
    const refused = fields.filter((field) => {
      const message = result.fieldErrors?.[field.dataset.field ?? ''];
      if (message) setError(field, message);
      return Boolean(message);
    });
    if (refused[0]) controlsOf(refused[0])[0]?.focus();
  });
}

export function initForms(): void {
  document.querySelectorAll<HTMLElement>('[data-form]').forEach(setUpForm);
}
