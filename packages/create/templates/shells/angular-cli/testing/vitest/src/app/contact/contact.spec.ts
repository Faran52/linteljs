import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { useSubmitContact } from '@apis/contact/contact-api';
import { type ContactResult } from '@apis/contact/contact-endpoints';
import { languages, resources } from '@i18n/config';
import { applyLanguage } from '@i18n/i18n';

import { Contact } from './contact';

vi.mock('@apis/contact/contact-api', { spy: true });

const last = languages.at(-1)?.id ?? 'en';

const send = vi.fn<ReturnType<typeof useSubmitContact>>();

const render = async (): Promise<ComponentFixture<Contact>> => {
  const harness = TestBed.createComponent(Contact);

  await harness.whenStable();

  return harness;
};

// A macrotask first: TanStack Form settles a submit on a promise the fixture does not track.
const settle = async (harness: ComponentFixture<Contact>): Promise<HTMLElement> => {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

  await harness.whenStable();

  return harness.nativeElement as HTMLElement;
};

const fill = async (harness: ComponentFixture<Contact>, selector: string, value: string): Promise<HTMLElement> => {
  const field = (harness.nativeElement as HTMLElement).querySelector<HTMLInputElement | HTMLTextAreaElement>(selector);

  if (field === null) {
    throw new Error(`No field matches ${selector}`);
  }

  field.value = value;
  field.dispatchEvent(new Event('input'));
  field.dispatchEvent(new Event('blur'));

  return await settle(harness);
};

const submit = async (harness: ComponentFixture<Contact>): Promise<HTMLElement> => {
  (harness.nativeElement as HTMLElement)
    .querySelector('form')
    ?.dispatchEvent(new Event('submit'));

  return await settle(harness);
};

describe('Contact', () => {
  beforeEach(() => {
    send.mockReset();
    vi.mocked(useSubmitContact).mockReset();
  });

  afterEach(() => {
    applyLanguage('en');
  });

  it('renders its heading, lede, button and confirmation in the language applied', async () => {
    applyLanguage(last);

    const harness = await render();
    const { common } = resources[last];
    const opened = harness.nativeElement as HTMLElement;
    const sendLabel = opened.querySelector('button[type="submit"]')?.textContent;

    expect(opened.querySelector('h1')?.textContent).toBe(common.contact);
    expect(opened.querySelector('h1 + p')?.textContent).toBe(common.contactLede);
    expect(sendLabel?.trim()).toBe(common.contactSend);

    await fill(harness, '#email', 'someone@example.com');
    await fill(harness, '#message', 'Ten characters, at least.');

    const root = await submit(harness);

    expect(root.querySelector('[role="status"]')?.textContent).toBe(common.contactSent);
  });

  it('labels its fields and says why in the language applied', async () => {
    applyLanguage(last);

    const harness = await render();
    const { common } = resources[last];
    const root = await fill(harness, '#email', 'not-an-address');
    const label = root.querySelector('label[for="email"]')?.textContent;
    const message = root.querySelector('#email-error')?.textContent;

    expect(label?.trim()).toBe(common.contactEmail);
    expect(message).toBe(common.contactEmailInvalid);
  });

  it('refuses what the rules refuse, and says why beside the field', async () => {
    const harness = await render();
    const root = await fill(harness, '#email', 'not-an-address');

    const message = root.querySelector('#email-error')?.textContent;

    expect(message).toBe('Enter a valid email address.');
  });

  it('flags only the field that was left', async () => {
    const harness = await render();
    const root = await fill(harness, '#email', 'not-an-address');

    const untouched = root.querySelector('#message-error');

    expect(untouched).toBeNull();
  });

  it('clears an error as soon as the value is valid', async () => {
    const harness = await render();
    const root = await fill(harness, '#email', 'not-an-address');
    const field = root.querySelector<HTMLInputElement>('#email');

    if (field === null) {
      throw new Error('No email field');
    }

    field.value = 'someone@example.com';
    field.dispatchEvent(new Event('input'));
    await settle(harness);

    const stale = root.querySelector('#email-error');

    expect(stale).toBeNull();
  });

  it('keeps Send open before a send is tried, while a field is still to fill', async () => {
    const harness = await render();
    const root = await fill(harness, '#email', 'someone@example.com');

    const disabled = root.querySelector('button')?.disabled;
    const busy = root
      .querySelector('button')
      ?.getAttribute('aria-busy');

    expect(disabled).toBe(false);
    expect(busy).toBe('false');
  });

  it('holds Send after a refused send until both fields are valid', async () => {
    const harness = await render();
    const refused = await submit(harness);
    const held = refused.querySelector('button')?.disabled;

    await fill(harness, '#email', 'someone@example.com');
    const root = await fill(harness, '#message', 'Ten characters, at least.');
    const reopened = root.querySelector('button')?.disabled;

    expect(held).toBe(true);
    expect(reopened).toBe(false);
  });

  it('holds Send while the message is on its way', async () => {
    const harness = await render();

    await fill(harness, '#email', 'someone@example.com');
    await fill(harness, '#message', 'Ten characters, at least.');

    const root = harness.nativeElement as HTMLElement;

    root
      .querySelector('form')
      ?.dispatchEvent(new Event('submit'));

    harness.detectChanges();

    const held = root.querySelector('button')?.disabled;
    const busy = root
      .querySelector('button')
      ?.getAttribute('aria-busy');

    expect(held).toBe(true);
    expect(busy).toBe('true');
  });

  it('sends once both fields are valid', async () => {
    const harness = await render();

    await fill(harness, '#email', 'someone@example.com');
    await fill(harness, '#message', 'Ten characters, at least.');

    const root = await submit(harness);
    const confirmed = root.querySelector('[role="status"]');

    expect(confirmed).not.toBeNull();
  });

  it('holds back an empty form and marks both fields', async () => {
    const harness = await render();
    const root = await submit(harness);

    const { common } = resources.en;
    const email = root.querySelector('#email-error')?.textContent;
    const message = root.querySelector('#message-error')?.textContent;
    const sentNotice = root.querySelector('[role="status"]');

    expect(email).toBe(common.contactEmailInvalid);
    expect(message).toBe(common.contactMessageShort);
    expect(sentNotice).toBeNull();
  });

  it('says a send failed, with what was typed kept and Send enabled', async () => {
    send.mockRejectedValue(new Error('unreachable'));
    vi.mocked(useSubmitContact).mockReturnValue(send);

    const harness = await render();

    await fill(harness, '#email', 'someone@example.com');
    await fill(harness, '#message', 'Ten characters, at least.');

    const root = await submit(harness);
    const alert = root.querySelector('[role="alert"]')?.textContent;
    const email = root.querySelector<HTMLInputElement>('#email')?.value;
    const message = root.querySelector<HTMLTextAreaElement>('#message')?.value;
    const disabled = root.querySelector('button')?.disabled;
    const sentNotice = root.querySelector('[role="status"]');

    expect(alert).toBe('Your message was not sent. Try again.');
    expect(email).toBe('someone@example.com');
    expect(message).toBe('Ten characters, at least.');
    expect(disabled).toBe(false);
    expect(sentNotice).toBeNull();
  });

  it('drops the failure once a retry starts, and sends', async () => {
    const { promise, resolve } = Promise.withResolvers<ContactResult>();

    send.mockRejectedValueOnce(new Error('unreachable'));
    send.mockReturnValueOnce(promise);
    vi.mocked(useSubmitContact).mockReturnValue(send);

    const harness = await render();

    await fill(harness, '#email', 'someone@example.com');
    await fill(harness, '#message', 'Ten characters, at least.');

    const refused = await submit(harness);
    const shown = refused.querySelector('[role="alert"]');
    const retrying = await submit(harness);
    const stale = retrying.querySelector('[role="alert"]');
    const held = retrying.querySelector('button')?.disabled;

    resolve({ status: 200 });

    const root = await settle(harness);
    const alert = root.querySelector('[role="alert"]');
    const sentNotice = root.querySelector('[role="status"]');

    expect(shown).not.toBeNull();
    expect(stale).toBeNull();
    expect(held).toBe(true);
    expect(alert).toBeNull();
    expect(sentNotice).not.toBeNull();
  });
});
