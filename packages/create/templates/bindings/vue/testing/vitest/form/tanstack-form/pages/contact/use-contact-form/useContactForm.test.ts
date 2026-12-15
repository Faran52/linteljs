import { defineComponent } from 'vue';
import { mount } from '@vue/test-utils';

import { installProviders } from '@lib/providers/installProviders';
import { type ContactKey } from '@services/contact-form/contactFormService';
import { type ContactResult } from '@apis/contact/contactEndpoints';

import { useContactForm } from './useContactForm';

import type { ContactForm } from './types';

const submitted = vi.hoisted(() => {
  return vi.fn();
});

vi.mock('@apis/contact', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@apis/contact')>();

  const useSubmitContact: typeof actual.useSubmitContact = () => {
    const submit = actual.useSubmitContact();

    return async (values) => {
      await submitted(values);

      return await submit(values);
    };
  };

  const mocked = { useSubmitContact };

  return mocked;
});

const VALID = {
  email: 'someone@example.com',
  message: 'Ten characters, at least.',
};

const translate = (key: ContactKey): string => {
  return `t:${key}`;
};

const mountForm = (): ContactForm => {
  let captured: ContactForm | undefined;

  const host = defineComponent({
    setup: () => {
      captured = useContactForm(translate);

      return () => {
        return null;
      };
    },
  });

  mount(host, { global: { plugins: [installProviders] } });

  if (captured === undefined) {
    throw new Error('The composable did not run.');
  }

  return captured;
};

const submitEvent = (): Event => {
  const event = new Event('submit', { cancelable: true });

  return event;
};

const fillValid = (form: ContactForm): void => {
  form.set('email', VALID.email);
  form.set('message', VALID.message);
};

describe('useContactForm', () => {
  it('names each field through the translate it is given', () => {
    const form = mountForm();
    const labels = [form.fields.email.label, form.fields.message.label];

    expect(labels).toStrictEqual(['t:contactEmail', 't:contactMessage']);
  });

  it('translates the rule a left field breaks', async () => {
    const form = mountForm();

    form.set('email', 'not-an-address');
    form.blur('email');

    await vi.waitFor(() => {
      expect(form.fields.email.error).toBe('t:contactEmailInvalid');
    });
  });

  it('holds a send until the rules pass', async () => {
    const form = mountForm();

    form.onSubmit(submitEvent());

    await vi.waitFor(() => {
      expect(form.canSubmit).toBe(false);
    });

    expect(form.sent).toBe(false);
  });

  it('sends valid values without letting the event through', async () => {
    const form = mountForm();
    const event = submitEvent();

    fillValid(form);
    form.onSubmit(event);

    await vi.waitFor(() => {
      expect(form.sent).toBe(true);
    });

    expect(event.defaultPrevented).toBe(true);
  });

  it('sends once while a send is pending, then opens Send again', async () => {
    const form = mountForm();

    fillValid(form);
    form.onSubmit(submitEvent());

    const pending = form.canSubmit;

    form.onSubmit(submitEvent());

    await vi.waitFor(() => {
      expect(form.canSubmit).toBe(true);
    });

    expect(pending).toBe(false);
    expect(submitted).toHaveBeenCalledTimes(1);
  });

  it('names a failed send, keeping the values and Send open', async () => {
    const form = mountForm();

    submitted.mockRejectedValueOnce(new Error('unreachable'));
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
    const form = mountForm();

    submitted.mockRejectedValueOnce(new Error('unreachable'));
    submitted.mockReturnValueOnce(promise);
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
