import {
  act,
  renderHook,
  waitFor,
} from '@testing-library/react-native';

import { AppProviders } from '@lib/providers/AppProviders';
import { type ContactKey } from '@services/contact-form/contactFormService';
import { useSubmitContact } from '@apis/contact';
import { type ContactResult } from '@apis/contact/contactEndpoints';

import { type ContactForm, useContactForm } from './useContactForm';

import type * as ContactApi from '@apis/contact';

interface FormResult {
  readonly current: ContactForm;
}

jest.mock('@apis/contact', () => {
  const mocked = { useSubmitContact: jest.fn() };

  return mocked;
});

const actual = jest.requireActual<typeof ContactApi>('@apis/contact');

const VALID = {
  email: 'someone@example.com',
  message: 'Ten characters, at least.',
};

const translate = (key: ContactKey): string => {
  return `t:${key}`;
};

const renderForm = async (): Promise<FormResult> => {
  const { result } = await renderHook(() => {
    return useContactForm(translate);
  }, { wrapper: AppProviders });

  return result;
};

const preventDefault = jest.fn();
const submit = jest.fn<ReturnType<ReturnType<typeof useSubmitContact>>, []>();

const fillValid = async (form: FormResult): Promise<void> => {
  await act(() => {
    form.current.fields.email.onChange(VALID.email);
    form.current.fields.message.onChange(VALID.message);
  });
};

const send = async (form: FormResult): Promise<void> => {
  await act(() => {
    form.current.onSubmit({ preventDefault });
  });
};

describe('useContactForm', () => {
  beforeEach(() => {
    submit.mockReset();
    jest.mocked(useSubmitContact).mockImplementation(actual.useSubmitContact);
  });

  it('names each field through the translate it is given', async () => {
    const form = await renderForm();
    const labels = [form.current.fields.email.label, form.current.fields.message.label];

    expect(labels).toStrictEqual(['t:contactEmail', 't:contactMessage']);
  });

  it('translates the rule a left field breaks', async () => {
    const form = await renderForm();

    await act(() => {
      form.current.fields.email.onChange('not-an-address');
    });

    await act(() => {
      form.current.fields.email.onBlur?.();
    });

    await waitFor(() => {
      expect(form.current.fields.email.error).toBe('t:contactEmailInvalid');
    });
  });

  it('holds a send until the rules pass', async () => {
    const form = await renderForm();

    await send(form);

    await waitFor(() => {
      expect(form.current.canSubmit).toBe(false);
    });

    expect(form.current.sent).toBe(false);
  });

  it('sends valid values without letting the event through', async () => {
    const form = await renderForm();

    await fillValid(form);
    await send(form);

    await waitFor(() => {
      expect(form.current.sent).toBe(true);
    });

    expect(preventDefault).toHaveBeenCalled();
  });

  it('names a failed send, keeping the values and Send open', async () => {
    submit.mockRejectedValue(new Error('unreachable'));
    jest.mocked(useSubmitContact).mockReturnValue(submit);

    const form = await renderForm();

    await fillValid(form);
    await send(form);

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

    submit.mockRejectedValueOnce(new Error('unreachable'));
    submit.mockReturnValueOnce(promise);
    jest.mocked(useSubmitContact).mockReturnValue(submit);

    const form = await renderForm();

    await fillValid(form);
    await send(form);

    await waitFor(() => {
      expect(form.current.failed).toBe(true);
    });

    await send(form);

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
