// @vitest-environment node
import { fail } from '@sveltejs/kit';

import { type ContactValues } from '@services/contact-form/contactFormService';
import { type ContactResult } from '@apis/contact/contactEndpoints';

import { actions } from './+page.server';

const submit = vi.hoisted(() => {
  return vi.fn<(values: ContactValues) => Promise<ContactResult>>();
});

vi.mock('@apis/contact/contactEndpoints', () => {
  const mocked = { submitContact: submit };

  return mocked;
});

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

const post = async (formData: FormData): ReturnType<typeof actions.default> => {
  const request = new Request('http://localhost/contact', {
    method: 'POST',
    body: formData,
  });

  return await actions.default({ request });
};

describe('the contact action', () => {
  beforeEach(() => {
    submit.mockReset();
    submit.mockResolvedValue({ status: 200 });
  });

  it('submits values the rules accept and answers sent', async () => {
    const formData = formDataOf(VALID);

    const answer = await post(formData);

    expect(answer).toStrictEqual({ stage: 'sent', values: VALID });
    expect(submit).toHaveBeenCalledExactlyOnceWith(VALID);
  });

  it('refuses values a rule fails, keeping them and submitting nothing', async () => {
    const values = {
      email: 'not-an-address',
      message: VALID.message,
    };
    const formData = formDataOf(values);
    const refusal = fail(422, { stage: 'refused', values });

    const answer = await post(formData);

    expect(answer).toStrictEqual(refusal);
    expect(submit).not.toHaveBeenCalled();
  });

  it('reads a missing field and a file as empty', async () => {
    const formData = new FormData();
    const refusal = fail(422, { stage: 'refused', values: { email: '', message: '' } });

    formData.set('message', new File([VALID.message], 'message.txt'));

    const answer = await post(formData);

    expect(answer).toStrictEqual(refusal);
  });

  it('answers a send that rejects as failed, keeping the values', async () => {
    const formData = formDataOf(VALID);
    const failure = fail(502, { stage: 'failed', values: VALID });

    submit.mockRejectedValue(new Error('unreachable'));

    const answer = await post(formData);

    expect(answer).toStrictEqual(failure);
  });

  it('sends on the retry after a failure', async () => {
    const formData = formDataOf(VALID);

    submit.mockRejectedValueOnce(new Error('unreachable'));
    await post(formData);

    const answer = await post(formData);

    expect(answer).toStrictEqual({ stage: 'sent', values: VALID });
  });
});
