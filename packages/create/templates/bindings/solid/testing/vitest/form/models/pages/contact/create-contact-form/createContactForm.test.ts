import { createComponent } from 'solid-js';
import { render, waitFor } from '@solidjs/testing-library';

import { AppProviders } from '@lib/providers/AppProviders';
import { type ContactKey } from '@services/contact-form/contactFormService';
import { createSubmitContact } from '@apis/contact';
import { type ContactResult } from '@apis/contact/contactEndpoints';

import { type ContactForm, createContactForm } from './createContactForm';

import type { JSX } from '@solidjs/web';

vi.mock('@apis/contact', { spy: true });

const VALID = {
  email: 'someone@example.com',
  message: 'Ten characters, at least.',
};

const submit = vi.fn<ReturnType<typeof createSubmitContact>>();

const translate = (key: ContactKey): string => {
  return `t:${key}`;
};

const renderForm = (): ContactForm => {
  let captured: ContactForm | undefined;

  const host = (): JSX.Element => {
    captured = createContactForm(translate);

    return null;
  };

  render(() => {
    return createComponent(AppProviders, {
      get children() {
        return createComponent(host, {});
      },
    });
  });

  if (captured === undefined) {
    throw new Error('The primitive did not run.');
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

const waitForFailure = async (form: ContactForm): Promise<void> => {
  await waitFor(() => {
    const failed = form.failed();

    expect(failed).toBe(true);
  });
};

describe('createContactForm', () => {
  beforeEach(() => {
    submit.mockReset();
    vi.mocked(createSubmitContact).mockReset();
  });

  it('names each field through the translate it is given', () => {
    const form = renderForm();
    const labels = [form.fields.email.label, form.fields.message.label];

    expect(labels).toStrictEqual(['t:contactEmail', 't:contactMessage']);
  });

  it('translates the rule a left field breaks', async () => {
    const form = renderForm();

    form.fields.email.onChange('not-an-address');
    form.fields.email.onBlur?.();

    await waitFor(() => {
      expect(form.fields.email.error).toBe('t:contactEmailInvalid');
    });
  });

  it('holds a send until the rules pass', async () => {
    const form = renderForm();
    const event = submitEvent();

    form.onSubmit(event);

    await waitFor(() => {
      const open = form.canSubmit();

      expect(open).toBe(false);
    });

    const sent = form.sent();

    expect(sent).toBe(false);
  });

  it('sends valid values without letting the event through', async () => {
    const form = renderForm();
    const event = submitEvent();

    fillValid(form);
    form.onSubmit(event);

    await waitFor(() => {
      const sent = form.sent();

      expect(sent).toBe(true);
    });

    expect(event.defaultPrevented).toBe(true);
  });

  it('names a failed send, keeping the values and Send open', async () => {
    vi.mocked(createSubmitContact).mockReturnValue(submit);

    const form = renderForm();

    submit.mockRejectedValue(new Error('unreachable'));
    fillValid(form);
    form.onSubmit(submitEvent());
    await waitForFailure(form);

    const values = {
      email: form.fields.email.value,
      message: form.fields.message.value,
    };
    const open = form.canSubmit();
    const sent = form.sent();

    expect(values).toStrictEqual(VALID);
    expect(open).toBe(true);
    expect(sent).toBe(false);
  });

  it('names a broken rule at once after a failed send', async () => {
    vi.mocked(createSubmitContact).mockReturnValue(submit);

    const form = renderForm();

    submit.mockRejectedValue(new Error('unreachable'));
    fillValid(form);
    form.onSubmit(submitEvent());
    await waitForFailure(form);
    form.fields.email.onChange('not-an-address');

    await waitFor(() => {
      expect(form.fields.email.error).toBe('t:contactEmailInvalid');
    });
  });

  it('drops the failure once a retry starts, and sends', async () => {
    const { promise, resolve } = Promise.withResolvers<ContactResult>();

    vi.mocked(createSubmitContact).mockReturnValue(submit);

    const form = renderForm();

    submit.mockRejectedValueOnce(new Error('unreachable'));
    submit.mockReturnValueOnce(promise);
    fillValid(form);
    form.onSubmit(submitEvent());
    await waitForFailure(form);
    form.onSubmit(submitEvent());

    await waitFor(() => {
      const open = form.canSubmit();

      expect(open).toBe(false);
    });

    const retrying = form.failed();

    resolve({ status: 200 });

    await waitFor(() => {
      const sent = form.sent();

      expect(sent).toBe(true);
    });

    const failed = form.failed();

    expect(retrying).toBe(false);
    expect(failed).toBe(false);
  });
});
