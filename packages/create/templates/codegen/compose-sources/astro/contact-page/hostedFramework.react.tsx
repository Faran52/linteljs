import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import { AppProviders } from '@lib/providers/AppProviders';
import { useSubmitContact } from '@apis/contact';

import { ContactPage } from './ContactPage';

import type { ContactCopyKey } from './utils/contactCopyUtils';

export const testing = {
  events: fireEvent,
  screen,
  waitFor: (check: () => void) => {
    return waitFor(check);
  },
};

export const mountPage = (inEnglish: (key: ContactCopyKey) => string): void => {
  render(
    <AppProviders>
      <ContactPage translate={inEnglish} />
    </AppProviders>,
  );
};

export const fillField = (label: string, value: string): void => {
  const field = screen.getByLabelText(label);

  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};

export const retypeEmail = (): void => {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'someone@example.com' } });
};

export const headingCase = (renderPage: () => void): void => {};

export const failedCases = (renderPage: () => void, fill: (label: string, value: string) => void): void => {
  it('says a send failed, keeps what was typed and sends on the retry', async () => {
    const submit = vi.fn<ReturnType<typeof useSubmitContact>>();

    submit.mockRejectedValueOnce(new Error('unreachable'));
    submit.mockResolvedValueOnce({ status: 200 });
    vi.mocked(useSubmitContact).mockReturnValue(submit);
    renderPage();
    fill('Email', 'someone@example.com');
    fill('Message', 'Ten characters, at least.');
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    const alert = await screen.findByRole('alert');
    const typed = screen.getByDisplayValue('someone@example.com');

    expect(alert.textContent).toBe('Your message was not sent. Try again.');
    expect(typed).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    const element = await screen.findByRole('status');
    const stale = screen.queryByRole('alert');

    expect(element).toBeTruthy();
    expect(stale).toBeNull();
  });
};

export const expectSent = async (): Promise<void> => {
  const element = await screen.findByRole('status');
  expect(element).toBeTruthy();
};
