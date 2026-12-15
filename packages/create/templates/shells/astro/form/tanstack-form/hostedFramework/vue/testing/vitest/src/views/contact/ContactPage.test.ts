import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';

import { installProviders } from '@lib/providers/installProviders';
import { useSubmitContact } from '@apis/contact';

import ContactPage from './ContactPage.vue';

vi.mock('@apis/contact', { spy: true });

const mounted = {
  global: { plugins: [installProviders] },
  props: {
    phrase: (key: string): string => {
      return `t:${key}`;
    },
  },
};

const fill = async (view: ReturnType<typeof mount>, selector: string, value: string): Promise<void> => {
  const field = view.get(selector);

  await field.setValue(value);
  await field.trigger('blur');
};

describe('ContactPage', () => {
  beforeEach(() => {
    vi.mocked(useSubmitContact).mockReset();
  });

  it('names the page and its send button in the words it is handed', () => {
    const view: ReturnType<typeof mount> = mount(ContactPage, mounted);

    const title = view
      .get('h1')
      .text();
    const send = view
      .get('button')
      .text();

    expect(title).toBe('t:contact');
    expect(send).toBe('t:contactSend');
  });

  it('says why a field is refused in the words it is handed', async () => {
    const view: ReturnType<typeof mount> = mount(ContactPage, mounted);

    await fill(view, 'input', 'not-an-address');
    await nextTick();

    const message = view
      .get('#email-error')
      .text();

    expect(message).toBe('t:contactEmailInvalid');
  });

  it('confirms in the words it is handed once both fields are valid', async () => {
    const view: ReturnType<typeof mount> = mount(ContactPage, mounted);

    await fill(view, 'input', 'someone@example.com');
    await fill(view, 'textarea', 'Ten characters, at least.');

    await view
      .get('form')
      .trigger('submit');

    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });

    await nextTick();

    const confirmed = view
      .get('[role="status"]')
      .text();

    expect(confirmed).toBe('t:contactSent');
  });

  it('says a send failed, keeps what was typed and sends on the retry', async () => {
    const submit = vi.fn<ReturnType<typeof useSubmitContact>>();

    submit.mockRejectedValueOnce(new Error('unreachable'));
    submit.mockResolvedValueOnce({ status: 200 });
    vi.mocked(useSubmitContact).mockReturnValue(submit);

    const view: ReturnType<typeof mount> = mount(ContactPage, mounted);

    await fill(view, 'input', 'someone@example.com');
    await fill(view, 'textarea', 'Ten characters, at least.');

    await view
      .get('form')
      .trigger('submit');

    const message = await vi.waitFor(() => {
      return view
        .get('[role="alert"]')
        .text();
    });

    const typed = view
      .get<HTMLInputElement>('input')
      .element
      .value;

    expect(message).toBe('t:contactSendFailed');
    expect(typed).toBe('someone@example.com');

    await view
      .get('form')
      .trigger('submit');

    await vi.waitFor(() => {
      view.get('[role="status"]');
    });

    const stale = view
      .find('[role="alert"]')
      .exists();

    expect(stale).toBe(false);
  });
});
