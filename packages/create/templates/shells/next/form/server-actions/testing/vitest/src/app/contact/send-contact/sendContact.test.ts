import { type ContactValues } from '@services/contact-form/contactFormService';
import { type SubmitContact } from '@apis/contact/contactEndpoints';

import { type ContactState, sendContact } from './sendContact';

const create = vi.hoisted(() => {
  return vi.fn<() => SubmitContact>();
});

vi.mock('@apis/contact/contactEndpoints', () => {
  const mocked = { createSubmitContact: create };

  return mocked;
});

const OPEN: ContactState = {
  stage: 'open',
  values: {
    email: '',
    message: '',
  },
};

const VALID = {
  email: 'someone@example.com',
  message: 'Ten characters, at least.',
};

const submit = vi.fn<SubmitContact>();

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

    const state = await sendContact(OPEN, formData);

    expect(state).toStrictEqual({ stage: 'sent', values: VALID });
    expect(submit).toHaveBeenCalledExactlyOnceWith(VALID);
  });

  it('refuses values a rule fails, keeping them and submitting nothing', async () => {
    const values = {
      email: 'not-an-address',
      message: VALID.message,
    };
    const formData = formDataOf(values);

    const state = await sendContact(OPEN, formData);

    expect(state).toStrictEqual({ stage: 'refused', values });
    expect(submit).not.toHaveBeenCalled();
  });

  it('reads a missing field and a file as empty', async () => {
    const formData = new FormData();

    formData.set('message', new File([VALID.message], 'message.txt'));

    const state = await sendContact(OPEN, formData);

    expect(state).toStrictEqual({ stage: 'refused', values: OPEN.values });
  });

  it('answers failed for a send that was refused, keeping the values', async () => {
    const formData = formDataOf(VALID);

    submit.mockRejectedValue(new Error('unreachable'));

    const state = await sendContact(OPEN, formData);

    expect(state).toStrictEqual({ stage: 'failed', values: VALID });
  });

  it('lets a configuration error through', async () => {
    const formData = formDataOf(VALID);

    create
      .mockImplementation(() => {
        throw new Error('API_URL is not set');
      });

    const sending = sendContact(OPEN, formData);

    await expect(sending).rejects.toThrow('API_URL');
  });
});
