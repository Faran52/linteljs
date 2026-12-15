import {
  act,
  renderHook,
  waitFor,
} from '@testing-library/react';

import { type ContactKey } from '@services/contact-form/contactFormService';
import { useSubmitContact } from '@apis/contact';
import { type ContactResult } from '@apis/contact/contactEndpoints';

import { WithProviders } from '@mocks/WithProviders';

import { type ContactForm, useContactForm } from './useContactForm';

interface FormResult {
  readonly current: ContactForm;
}

vi.mock('@apis/contact', { spy: true });

const VALID = {
  email: 'someone@example.com',
  message: 'Ten characters, at least.',
};

const translate = (key: ContactKey): string => {
  return `t:${key}`;
};

const renderForm = (): FormResult => {
  const { result } = renderHook(() => {
    return useContactForm(translate);
  }, { wrapper: WithProviders });

  return result;
};

const preventDefault = vi.fn();
const submit = vi.fn<ReturnType<typeof useSubmitContact>>();

const fillValid = (form: FormResult): void => {
  act(() => {
    form.current.fields.email.onChange(VALID.email);
    form.current.fields.message.onChange(VALID.message);
  });
};

const send = (form: FormResult): void => {
  act(() => {
    form.current.onSubmit({ preventDefault });
  });
};

describe('useContactForm', () => {
  beforeEach(() => {
    submit.mockReset();
    vi.mocked(useSubmitContact).mockReset();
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

  it('holds a send until the rules pass', async () => {
    const form = renderForm();

    send(form);

    await waitFor(() => {
      expect(form.current.canSubmit).toBe(false);
    });

    expect(form.current.sent).toBe(false);
  });

  it('sends valid values without letting the event through', async () => {
    const form = renderForm();

    fillValid(form);
    send(form);

    await waitFor(() => {
      expect(form.current.sent).toBe(true);
    });

    expect(preventDefault).toHaveBeenCalled();
  });

  it('names a failed send, keeping the values and Send open', async () => {
    vi.mocked(useSubmitContact).mockReturnValue(submit);

    const form = renderForm();

    submit.mockRejectedValue(new Error('unreachable'));
    fillValid(form);
    send(form);

    await waitFor(() => {
      expect(form.current.failed).toBe(true);
    });

    const values = {
      email: form.current.fields.email.value,
      message: form.current.fields.message.value,
    };

    expect(values).toStrictEqual(VALID);
    expect(form.current.canSubmit).toBe(true);
    expect(form.current.submitting).toBe(false);
    expect(form.current.sent).toBe(false);
  });

  it('drops the failure once a retry starts, and sends', async () => {
    const { promise, resolve } = Promise.withResolvers<ContactResult>();

    vi.mocked(useSubmitContact).mockReturnValue(submit);

    const form = renderForm();

    submit.mockRejectedValueOnce(new Error('unreachable'));
    submit.mockReturnValueOnce(promise);
    fillValid(form);
    send(form);

    await waitFor(() => {
      expect(form.current.failed).toBe(true);
    });

    send(form);

    await waitFor(() => {
      expect(form.current.submitting).toBe(true);
    });

    expect(form.current.failed).toBe(false);

    await act(async () => {
      resolve({ status: 200 });
      await promise;
    });

    await waitFor(() => {
      expect(form.current.sent).toBe(true);
    });

    expect(form.current.failed).toBe(false);
  });
});
