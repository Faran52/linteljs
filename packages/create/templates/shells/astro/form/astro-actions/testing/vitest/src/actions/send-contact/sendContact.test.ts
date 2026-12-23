import { type ContactValues } from '@services/contact-form/contactFormService';
import { type SubmitContact } from '@apis/contact/contactEndpoints';

import { sendContact } from './sendContact';

const create = vi.hoisted(() => {
  return vi.fn<() => SubmitContact>();
});

vi.mock('@apis/contact/contactEndpoints', () => {
  const mocked = { createSubmitContact: create };

  return mocked;
});

const submit = vi.fn<SubmitContact>();

const VALID = {
  email: 'someone@example.com',
  message: 'Ten characters, at least.',
};

const formDataOf = (values: ContactValues): FormData => {
  const formData = new FormData();

  formData.set('email', values.email);
  formData.set('message', values.message);

  return formData;
};

describe('sendContact', () => {
  beforeEach(() => {
    submit.mockReset();
    submit.mockResolvedValue({ status: 200 });
    create.mockReset();
    create.mockReturnValue(submit);
  });

  it('submits values the rules accept and answers sent', async () => {
    const formData = formDataOf(VALID);

    const state = await sendContact(formData);

    expect(state).toStrictEqual({ stage: 'sent', values: VALID });
    expect(submit).toHaveBeenCalledExactlyOnceWith(VALID);
  });

  it('refuses values a rule fails, keeping them and submitting nothing', async () => {
    const values = {
      email: 'not-an-address',
      message: VALID.message,
    };
    const formData = formDataOf(values);

    const state = await sendContact(formData);

    expect(state).toStrictEqual({ stage: 'refused', values });
    expect(submit).not.toHaveBeenCalled();
  });

  it('reads a missing field and a file as empty', async () => {
    const formData = new FormData();

    formData.set('message', new File([VALID.message], 'message.txt'));

    const state = await sendContact(formData);

    const empty: ContactValues = {
      email: '',
      message: '',
    };

    expect(state).toStrictEqual({ stage: 'refused', values: empty });
  });

  it('answers failed for a send that rejects, keeping the values', async () => {
    const formData = formDataOf(VALID);

    submit.mockRejectedValue(new Error('unreachable'));

    const state = await sendContact(formData);

    expect(state).toStrictEqual({ stage: 'failed', values: VALID });
  });

  it('sends on the retry after a failure', async () => {
    const formData = formDataOf(VALID);

    submit.mockRejectedValueOnce(new Error('unreachable'));
    await sendContact(formData);

    const state = await sendContact(formData);

    expect(state).toStrictEqual({ stage: 'sent', values: VALID });
  });

  it('lets a configuration error through', async () => {
    const formData = formDataOf(VALID);

    create
      .mockImplementation(() => {
        throw new Error('API_URL is not set');
      });

    const sending = sendContact(formData);

    await expect(sending).rejects.toThrow('API_URL');
  });
});
