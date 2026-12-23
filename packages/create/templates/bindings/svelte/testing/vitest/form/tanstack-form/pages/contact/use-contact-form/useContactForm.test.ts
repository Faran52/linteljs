import { render } from '@testing-library/svelte';

import { useSubmitContact } from '@lib/apis/contact/index.ts';

import WithContactForm from '@mocks/WithContactForm.svelte';

import { type ContactForm, useContactForm } from './useContactForm';

import type { ContactResult } from '@lib/apis/contact/contactEndpoints.ts';
import type { ContactKey } from '@lib/services/contact-form/contactFormService.ts';

vi.mock('@lib/apis/contact/index.ts', { spy: true });

const VALID = {
  email: 'someone@example.com',
  message: 'Ten characters, at least.',
};

const submit = vi.fn<ReturnType<typeof useSubmitContact>>();

const translate = (key: ContactKey): string => {
  return `t:${key}`;
};

const renderForm = (): ContactForm => {
  let captured: ContactForm | undefined;

  render(WithContactForm, {
    run: () => {
      captured = useContactForm(translate);
    },
  });

  if (captured === undefined) {
    throw new Error('The hook did not run.');
  }

  return captured;
};

const submitEvent = (): SubmitEvent => {
  const event = new SubmitEvent('submit', { cancelable: true });

  return event;
};

const fillValid = (form: ContactForm): void => {
  form.fields.email.onChange(VALID.email);
  form.fields.message.onChange(VALID.message);
};

describe('useContactForm', () => {
  beforeEach(() => {
    submit.mockReset();
    vi.mocked(useSubmitContact).mockReset();
  });

  it('names each field through the translate it is given', () => {
    const form = renderForm();
    const labels = [form.fields.email.label, form.fields.message.label];

    expect(labels).toStrictEqual(['t:contactEmail', 't:contactMessage']);
  });

  it('shows no error on a field not yet left', () => {
    const form = renderForm();

    form.fields.email.onChange('not-an-address');

    expect(form.fields.email.error).toBeUndefined();
  });

  it('translates the rule a left field breaks', async () => {
    const form = renderForm();

    form.fields.email.onChange('not-an-address');
    form.fields.email.onBlur?.();

    await vi.waitFor(() => {
      expect(form.fields.email.error).toBe('t:contactEmailInvalid');
    });

    expect(form.fields.email.value).toBe('not-an-address');
  });

  it('holds a send until the rules pass', async () => {
    const form = renderForm();

    expect(form.canSubmit).toBe(true);

    form.onSubmit(submitEvent());

    await vi.waitFor(() => {
      expect(form.canSubmit).toBe(false);
    });

    expect(form.sent).toBe(false);
  });

  it('sends valid values without letting the event through', async () => {
    const form = renderForm();
    const event = submitEvent();

    fillValid(form);
    form.onSubmit(event);

    await vi.waitFor(() => {
      expect(form.sent).toBe(true);
    });

    expect(event.defaultPrevented).toBe(true);
  });

  it('names a failed send, keeping the values and Send open', async () => {
    vi.mocked(useSubmitContact).mockReturnValue(submit);

    const form = renderForm();

    submit.mockRejectedValue(new Error('unreachable'));
    fillValid(form);
    form.onSubmit(submitEvent());

    await vi.waitFor(() => {
      expect(form.failed).toBe(true);
    });

    const values = {
      email: form.fields.email.value,
      message: form.fields.message.value,
    };

    expect(values).toStrictEqual(VALID);
    expect(form.canSubmit).toBe(true);
    expect(form.sent).toBe(false);
  });

  it('drops the failure once a retry starts, and sends', async () => {
    const { promise, resolve } = Promise.withResolvers<ContactResult>();

    vi.mocked(useSubmitContact).mockReturnValue(submit);

    const form = renderForm();

    submit.mockRejectedValueOnce(new Error('unreachable'));
    submit.mockReturnValueOnce(promise);
    fillValid(form);
    form.onSubmit(submitEvent());

    await vi.waitFor(() => {
      expect(form.failed).toBe(true);
    });

    form.onSubmit(submitEvent());

    await vi.waitFor(() => {
      expect(form.canSubmit).toBe(false);
    });

    expect(form.failed).toBe(false);

    resolve({ status: 200 });

    await vi.waitFor(() => {
      expect(form.sent).toBe(true);
    });

    expect(form.failed).toBe(false);
  });
});
