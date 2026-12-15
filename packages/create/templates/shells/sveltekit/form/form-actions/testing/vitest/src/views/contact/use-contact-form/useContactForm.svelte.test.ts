import { type ContactKey } from '@services/contact-form/contactFormService';

import {
  type ContactAnswer,
  type ContactForm,
  useContactForm,
} from './useContactForm.svelte';

import type { SubmitFunction } from '$app/forms';

type SendInput = Parameters<SubmitFunction>[0];
type Settle = Exclude<Awaited<ReturnType<SubmitFunction>>, void>;
type SettleInput = Parameters<Settle>[0];

const VALID = {
  email: 'someone@example.com',
  message: 'Ten characters, at least.',
};

const SENT: ContactAnswer = {
  stage: 'sent',
  values: VALID,
};

const REFUSED: ContactAnswer = {
  stage: 'refused',
  values: {
    email: 'not-an-address',
    message: VALID.message,
  },
};

const FAILED: ContactAnswer = {
  stage: 'failed',
  values: VALID,
};

interface Page {
  answer: ContactAnswer | null;
}

const translate = (key: ContactKey): string => {
  return `t:${key}`;
};

const pageOf = (answer: ContactAnswer | null): Page => {
  const page = $state<Page>({ answer });

  return page;
};

const formOf = (page: Page): ContactForm => {
  return useContactForm(() => {
    return page.answer;
  }, translate);
};

const sendInput = (): SendInput => {
  const input: SendInput = {
    action: new URL('http://localhost/contact'),
    formData: new FormData(),
    formElement: document.createElement('form'),
    controller: new AbortController(),
    submitter: null,
    cancel: vi.fn(),
  };

  return input;
};

// What Kit does with a post: hands it to the hook, then settles it with an `update` that fills the page's `form`.
const post = async (form: ContactForm, update: SettleInput['update']): Promise<void> => {
  const input = sendInput();
  const settle = await form.onSend(input);

  await settle?.({
    action: input.action,
    formData: input.formData,
    formElement: input.formElement,
    result: {
      type: 'success',
      status: 200,
      location: '/contact',
    },
    update,
  });
};

describe('useContactForm', () => {
  it('names each field through the translate it is given', () => {
    const page = pageOf(null);
    const form = formOf(page);
    const labels = [form.fields.email.label, form.fields.message.label];

    expect(labels).toStrictEqual(['t:contactEmail', 't:contactMessage']);
  });

  it('names the rule a field breaks once it is left, and only for that field', () => {
    const page = pageOf(null);
    const form = formOf(page);

    form.fields.email.onChange('not-an-address');

    expect(form.fields.email.error).toBeUndefined();

    form.fields.email.onBlur?.();

    expect(form.fields.email.error).toBe('t:contactEmailInvalid');
    expect(form.fields.message.error).toBeUndefined();
  });

  it('names what a refused send is missing until the rules pass', () => {
    const page = pageOf(null);
    const form = formOf(page);

    page.answer = REFUSED;

    expect(form.fields.message.error).toBe('t:contactMessageShort');
    expect(form.sent).toBe(false);

    form.fields.message.onChange(VALID.message);

    expect(form.fields.message.error).toBeUndefined();
  });

  it('starts from the values of a refusal rendered before JavaScript loads', () => {
    const page = pageOf(REFUSED);
    const form = formOf(page);
    const { email, message } = form.fields;

    expect(email.value).toBe('not-an-address');
    expect(email.error).toBe('t:contactEmailInvalid');
    expect(message.value).toBe(VALID.message);
    expect(message.error).toBeUndefined();
  });

  it('submits until the answer lands, without a reset', async () => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    const page = pageOf(null);
    const form = formOf(page);
    const update = vi.fn(async () => {
      await promise;
      page.answer = SENT;
    });

    expect(form.submitting).toBe(false);

    const posting = post(form, update);

    expect(form.submitting).toBe(true);
    expect(form.sent).toBe(false);

    resolve(undefined);
    await posting;

    expect(form.submitting).toBe(false);
    expect(form.sent).toBe(true);
    expect(update).toHaveBeenCalledExactlyOnceWith({ reset: false });
  });

  it('names a failed send, keeping the values and every broken rule named', () => {
    const page = pageOf(FAILED);
    const form = formOf(page);
    const { email, message } = form.fields;

    expect(form.failed).toBe(true);
    expect(form.sent).toBe(false);
    expect(form.submitting).toBe(false);
    expect([email.value, message.value]).toStrictEqual([VALID.email, VALID.message]);

    email.onChange('not-an-address');

    expect(email.error).toBe('t:contactEmailInvalid');
  });

  it('drops the failure once a retry starts, and sends', async () => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    const page = pageOf(FAILED);
    const form = formOf(page);

    const posting = post(form, async () => {
      await promise;
      page.answer = SENT;
    });

    expect(form.submitting).toBe(true);
    expect(form.failed).toBe(false);

    resolve(undefined);
    await posting;

    expect(form.sent).toBe(true);
    expect(form.failed).toBe(false);
  });
});
