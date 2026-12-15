import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library';

import { AppProviders } from '@lib/providers/AppProviders';
import { createSubmitContact } from '@apis/contact';
import { t } from '@i18n/i18n';

import { ContactPage } from './ContactPage';

import type { ContactCopyKey } from './utils/contactCopyUtils';

vi.mock('@apis/contact', { spy: true });

const inEnglish = (key: ContactCopyKey): string => {
  return t(key);
};

const renderPage = (): void => {
  render(() => {
    return (
      <AppProviders>
        <ContactPage translate={inEnglish} />
      </AppProviders>
    );
  });
};

const fill = (label: string, value: string): void => {
  const field = screen.getByLabelText(label);

  fireEvent.input(field, { target: { value } });
  fireEvent.blur(field);
};

describe('ContactPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('refuses what the rules refuse, and says why beside the field', async () => {
    renderPage();
    fill('Email', 'not-an-address');

    const element = await screen.findByText('Enter a valid email address.');
    expect(element).toBeTruthy();
  });

  it('flags only the field that was left', async () => {
    renderPage();
    fill('Email', 'not-an-address');
    await screen.findByText('Enter a valid email address.');

    const untouched = screen.queryByText('Write a message of at least ten characters.');

    expect(untouched).toBeNull();
  });

  it('clears an error as soon as the value is valid', async () => {
    renderPage();
    fill('Email', 'not-an-address');
    await screen.findByText('Enter a valid email address.');
    fireEvent.input(screen.getByLabelText('Email'), { target: { value: 'someone@example.com' } });

    await waitFor(() => {
      const stale = screen.queryByText('Enter a valid email address.');

      expect(stale).toBeNull();
    });
  });

  it('lets a send name the field still missing', async () => {
    renderPage();
    fill('Email', 'someone@example.com');
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    const element = await screen.findByText('Write a message of at least ten characters.');
    expect(element).toBeTruthy();
  });

  it('names itself and says what it does', () => {
    renderPage();

    const element = screen.getByRole('heading', { name: 'Contact' });
    expect(element).toBeTruthy();
    const element2 = screen.getByText(t('contactLede'));
    expect(element2).toBeTruthy();
  });

  it('sends once both fields are valid', async () => {
    renderPage();
    fill('Email', 'someone@example.com');
    fill('Message', 'Ten characters, at least.');
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    const sent = await screen.findByRole('status');

    expect(sent.textContent).toBe(t('contactSent'));
  });

  it('says a send failed, keeps what was typed and sends on the retry', async () => {
    const submit = vi.fn<ReturnType<typeof createSubmitContact>>();

    submit.mockRejectedValueOnce(new Error('unreachable'));
    submit.mockResolvedValueOnce({ status: 200 });
    vi.mocked(createSubmitContact).mockReturnValue(submit);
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
});
