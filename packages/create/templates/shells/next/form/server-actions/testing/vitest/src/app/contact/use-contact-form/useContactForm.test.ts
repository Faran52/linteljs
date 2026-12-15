import { startTransition, useActionState } from 'react';

import {
  act,
  renderHook,
  waitFor,
} from '@testing-library/react';

import { type ContactKey } from '@services/contact-form/contactFormService';

import { type ContactState, type sendContact } from '../send-contact/sendContact';
import { type ContactForm, useContactForm } from './useContactForm';

interface FormResult {
  readonly current: ContactForm;
}

const send = vi.hoisted(() => {
  return vi.fn<typeof sendContact>();
});

vi.mock('react', { spy: true });

vi.mock('../send-contact/sendContact', () => {
  const mocked = { sendContact: send };

  return mocked;
});

const VALID = {
  email: 'someone@example.com',
  message: 'Ten characters, at least.',
};

const SENT: ContactState = {
  stage: 'sent',
  values: VALID,
};

const REFUSED: ContactState = {
  stage: 'refused',
  values: {
    email: 'not-an-address',
    message: VALID.message,
  },
};

const translate = (key: ContactKey): string => {
  return `t:${key}`;
};

const renderForm = (): FormResult => {
  const { result } = renderHook(() => {
    return useContactForm(translate);
  });

  return result;
};

const fillValid = (form: FormResult): void => {
  act(() => {
    form.current.fields.email.onChange(VALID.email);
    form.current.fields.message.onChange(VALID.message);
  });
};

const post = (form: FormResult): void => {
  const formData = new FormData();

  act(() => {
    startTransition(() => {
      form.current.action(formData);
    });
  });
};

describe('useContactForm', () => {
  beforeEach(() => {
    send.mockReset();
    send.mockResolvedValue(SENT);
  });

  it('names each field through the translate it is given', () => {
    const form = renderForm();
    const labels = [form.current.fields.email.label, form.current.fields.message.label];

    expect(labels).toStrictEqual(['t:contactEmail', 't:contactMessage']);
  });

  it('translates the rule a left field breaks', async () => {
    const form = renderForm();

    act(() => {
      form.current.fields.email.onChange('not-an-address');
    });

    act(() => {
      form.current.fields.email.onBlur?.();
    });

    await waitFor(() => {
      expect(form.current.fields.email.error).toBe('t:contactEmailInvalid');
    });
  });

  it('holds a refused send until the rules pass', async () => {
    const form = renderForm();

    send.mockResolvedValue(REFUSED);
    post(form);

    await waitFor(() => {
      expect(form.current.canSubmit).toBe(false);
    });

    expect(form.current.sent).toBe(false);
    expect(form.current.fields.message.error).toBe('t:contactMessageShort');

    fillValid(form);

    expect(form.current.canSubmit).toBe(true);
  });

  it('starts from the values of a refusal rendered before JavaScript loads', () => {
    vi.mocked(useActionState).mockReturnValueOnce([
      REFUSED,
      vi.fn(),
      false,
    ]);

    const form = renderForm();
    const { email, message } = form.current.fields;

    expect(email.value).toBe('not-an-address');
    expect(email.error).toBe('t:contactEmailInvalid');
    expect(message.value).toBe(VALID.message);
    expect(message.error).toBeUndefined();
  });

  it('posts to the action, submitting until the answer', async () => {
    const { promise, resolve } = Promise.withResolvers<ContactState>();
    const form = renderForm();

    send.mockReturnValue(promise);
    post(form);

    await waitFor(() => {
      expect(form.current.submitting).toBe(true);
    });

    await act(async () => {
      resolve(SENT);
      await promise;
    });

    await waitFor(() => {
      expect(form.current.sent).toBe(true);
    });

    expect(form.current.submitting).toBe(false);
  });
});
