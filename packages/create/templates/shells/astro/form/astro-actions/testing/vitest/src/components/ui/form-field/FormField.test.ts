// @vitest-environment node
import { experimental_AstroContainer as AstroContainer } from 'astro/container';

import FormField from './FormField.astro';

describe('FormField', () => {
  it('labels a text input by its id', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(FormField, {
      props: {
        id: 'email',
        labelKey: 'contactEmail',
        value: 'ada@example.com',
      },
    });

    expect(html).toMatch(/<label[^>]*for="email"[^>]*data-i18n="contactEmail"[^>]*>Email/u);
    expect(html).toMatch(/<input[^>]*type="text"[^>]*value="ada@example.com"/u);
    expect(html).not.toContain('aria-describedby');
  });

  it('renders a textarea when multiline', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(FormField, {
      props: {
        id: 'message',
        labelKey: 'contactMessage',
        value: 'Hello there',
        multiline: true,
      },
    });

    expect(html).toMatch(/<textarea[^>]*name="message"[^>]*>Hello there<\/textarea>/u);
    expect(html).not.toContain('<input');
  });

  it('ties an error to the control, under its own key', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(FormField, {
      props: {
        id: 'email',
        labelKey: 'contactEmail',
        type: 'email',
        errorKey: 'contactEmailInvalid',
      },
    });

    expect(html).toMatch(/type="email"[^>]*aria-invalid="true"[^>]*aria-describedby="email-error"/u);
    expect(html).toMatch(/<p[^>]*id="email-error"[^>]*data-i18n="contactEmailInvalid"/u);
    expect(html).toContain('Enter a valid email address.');
  });

  it('keeps the typed text of a refused textarea as it was', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(FormField, {
      props: {
        id: 'message',
        labelKey: 'contactMessage',
        value: ' <b>short ',
        errorKey: 'contactMessageShort',
        multiline: true,
      },
    });

    expect(html).toMatch(/<textarea[^>]*aria-invalid="true"[^>]*> &lt;b&gt;short <\/textarea>/u);
  });

  it('leaves a textarea with no value empty', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(FormField, {
      props: {
        id: 'message',
        labelKey: 'contactMessage',
        multiline: true,
      },
    });

    expect(html).toMatch(/<textarea[^>]*><\/textarea>/u);
  });
});
