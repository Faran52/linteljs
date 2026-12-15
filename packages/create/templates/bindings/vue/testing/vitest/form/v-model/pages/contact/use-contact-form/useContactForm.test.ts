import { defineComponent } from 'vue';
import { mount } from '@vue/test-utils';

import { type ContactKey } from '@services/contact-form/contactFormService';
import { type ContactResult } from '@apis/contact/contactEndpoints';

import { useContactForm } from './useContactForm';

import type { ContactForm } from './types';

const submit = vi.hoisted(() => {
  return vi.fn();
});

vi.mock('@apis/contact', () => {
  const mocked = {
    useSubmitContact: () => {
      return submit;
    },
  };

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

  mount(host);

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
  beforeEach(() => {
    submit.mockReset();
    submit.mockResolvedValue({ status: 200 });
  });

  it('names each field through the translate it is given', () => {
    const form = mountForm();
    const labels = [form.fields.email.label, form.fields.message.label];

    expect(labels).toStrictEqual(['t:contactEmail', 't:contactMessage']);
  });

  it('holds what each field is set to', () => {
    const form = mountForm();
    const before = [form.fields.email.value, form.fields.message.value];

    fillValid(form);

    const after = [form.fields.email.value, form.fields.message.value];

    expect(before).toStrictEqual(['', '']);
    expect(after).toStrictEqual([VALID.email, VALID.message]);
  });

  it('translates the rule a field breaks once it is left', () => {
    const form = mountForm();

    form.set('email', 'not-an-address');

    const typing = form.fields.email.error;

    form.blur('email');

    expect(typing).toBeUndefined();
    expect(form.fields.email.error).toBe('t:contactEmailInvalid');
    expect(form.fields.message.error).toBeUndefined();
  });

  it('drops the error of a left field as soon as its value passes', () => {
    const form = mountForm();

    form.blur('email');
    form.set('email', VALID.email);

    expect(form.fields.email.error).toBeUndefined();
  });

  it('names every broken rule and holds Send after a refused attempt, until the rules pass', () => {
    const form = mountForm();
    const before = form.canSubmit;

    form.onSubmit(submitEvent());

    const errors = [form.fields.email.error, form.fields.message.error];
    const held = form.canSubmit;

    fillValid(form);

    expect(before).toBe(true);
    expect(errors).toStrictEqual(['t:contactEmailInvalid', 't:contactMessageShort']);
    expect(held).toBe(false);
    expect(form.canSubmit).toBe(true);
    expect(form.sent).toBe(false);
    expect(submit).not.toHaveBeenCalled();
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
    expect(submit).toHaveBeenCalledWith(VALID);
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
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('names a failed send, keeping the values and Send open', async () => {
    const form = mountForm();

    submit.mockRejectedValueOnce(new Error('unreachable'));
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
