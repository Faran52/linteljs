import {
  fireEvent,
  render,
  screen,
} from '@testing-library/svelte';

import type { ContactAnswer } from '@views/contact/use-contact-form/useContactForm.svelte';

import Page from './+page.svelte';

const VALID = {
  email: 'someone@example.com',
  message: 'Ten characters, at least.',
};

const REFUSED: ContactAnswer = {
  stage: 'refused',
  values: {
    email: 'not-an-address',
    message: VALID.message,
  },
};

describe('contact page', () => {
  it('opens empty, with no error and Send enabled', () => {
    render(Page, { form: null });

    const email = screen.getByLabelText<HTMLInputElement>('Email');
    const send = screen.getByRole<HTMLButtonElement>('button', { name: 'Send' });
    const error = screen.queryByText('Enter a valid email address.');

    expect(email.value).toBe('');
    expect(send.disabled).toBe(false);
    expect(error).toBeNull();
  });

  it('says why beside a field that was left', async () => {
    render(Page, { form: null });

    const email = screen.getByLabelText('Email');

    await fireEvent.input(email, { target: { value: 'not-an-address' } });
    await fireEvent.blur(email);

    const error = screen.getByText('Enter a valid email address.');

    expect(error).toBeTruthy();
  });

  it('posts without JavaScript, by the field names the action reads', () => {
    const { container } = render(Page, { form: null });
    const form = container.querySelector('form');
    const names = [...new FormData(form ?? undefined).keys()];

    expect(form?.method).toBe('post');
    expect(names).toStrictEqual(['email', 'message']);
  });

  it('keeps what a refused post typed, its errors named and Send enabled', () => {
    render(Page, { form: REFUSED });

    const email = screen.getByLabelText<HTMLInputElement>('Email');
    const message = screen.getByLabelText<HTMLTextAreaElement>('Message');
    const send = screen.getByRole<HTMLButtonElement>('button', { name: 'Send' });
    const error = screen.getByText('Enter a valid email address.');

    expect(email.value).toBe('not-an-address');
    expect(message.value).toBe(VALID.message);
    expect(send.disabled).toBe(false);
    expect(error).toBeTruthy();
  });

  it('shows the sent status in place of the form', () => {
    render(Page, { form: { stage: 'sent', values: VALID } });

    const status = screen.getByRole('status');
    const send = screen.queryByRole('button', { name: 'Send' });

    expect(status).toBeTruthy();
    expect(send).toBeNull();
  });

  it('says a send failed, with what was typed kept and Send enabled', () => {
    render(Page, { form: { stage: 'failed', values: VALID } });

    const alert = screen.getByRole('alert');
    const email = screen.getByLabelText<HTMLInputElement>('Email');
    const message = screen.getByLabelText<HTMLTextAreaElement>('Message');
    const send = screen.getByRole<HTMLButtonElement>('button', { name: 'Send' });

    expect(alert.textContent).toBe('Your message was not sent. Try again.');
    expect(email.value).toBe(VALID.email);
    expect(message.value).toBe(VALID.message);
    expect(send.disabled).toBe(false);
  });

  it('drops the failure once the retry is sent', async () => {
    const { rerender } = render(Page, { form: { stage: 'failed', values: VALID } });

    await rerender({ form: { stage: 'sent', values: VALID } });

    const status = screen.getByRole('status');
    const stale = screen.queryByRole('alert');

    expect(status).toBeTruthy();
    expect(stale).toBeNull();
  });
});
