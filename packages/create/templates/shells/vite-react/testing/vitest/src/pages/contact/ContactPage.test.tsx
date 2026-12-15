import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import { AppProviders } from '@lib/providers/AppProviders';
import { languages, resources } from '@i18n/config';
import { initI18n } from '@i18n/i18n';
import { useSubmitContact } from '@apis/contact';

import { ContactPage } from './ContactPage';

vi.mock('@apis/contact', { spy: true });

const renderPage = (): void => {
  render(
    <AppProviders>
      <ContactPage />
    </AppProviders>,
  );
};

const fill = (label: string, value: string): void => {
  const field = screen.getByLabelText(label);

  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};

const i18n = initI18n();
const last = languages.at(-1)?.id ?? 'en';

describe('ContactPage', () => {
  beforeEach(() => {
    vi.mocked(useSubmitContact).mockReset();
  });

  afterEach(async () => {
    await act(async () => {
      await i18n.changeLanguage('en');
    });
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
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'someone@example.com' } });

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

  it('sends once both fields are valid', async () => {
    renderPage();
    fill('Email', 'someone@example.com');
    fill('Message', 'Ten characters, at least.');
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    const element = await screen.findByRole('status');
    expect(element).toBeTruthy();
  });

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

  it('speaks the language chosen', async () => {
    renderPage();

    await act(async () => {
      await i18n.changeLanguage(last);
    });

    const { common } = resources[last];
    const title = screen.getByRole('heading', { level: 1 }).textContent;

    expect(title).toBe(common.contact);
    const element = screen.getByRole('button', { name: common.contactSend });
    expect(element).toBeTruthy();
  });

  it('labels its fields and says why in the language chosen', async () => {
    renderPage();

    await act(async () => {
      await i18n.changeLanguage(last);
    });

    const { common } = resources[last];
    fill(common.contactEmail, 'not-an-address');

    const element = await screen.findByText(common.contactEmailInvalid);
    expect(element).toBeTruthy();
  });
});
