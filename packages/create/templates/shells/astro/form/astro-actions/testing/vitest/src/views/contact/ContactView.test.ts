// @vitest-environment node
import { experimental_AstroContainer as AstroContainer } from 'astro/container';

import ContactView from './ContactView.astro';

import type { ContactState } from '../../actions/send-contact/sendContact';

const REFUSED: ContactState = {
  stage: 'refused',
  values: {
    email: 'not-an-address',
    message: 'Ten characters, at least.',
  },
};

const SENT: ContactState = {
  stage: 'sent',
  values: {
    email: 'someone@example.com',
    message: 'Ten characters, at least.',
  },
};

describe('ContactView', () => {
  it('posts an empty form to the contact action', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ContactView);

    expect(html).toMatch(/<form[^>]*method="POST"[^>]*action="\?_action=contact"/u);
    expect(html).toMatch(/<button[^>]*type="submit"/u);
    expect(html).not.toContain('aria-invalid="true"');
    expect(html).not.toContain('role="status"');
  });

  it('answers a refusal with the typed values and the error of the field a rule fails', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ContactView, { props: { state: REFUSED } });

    expect(html).toMatch(/<input[^>]*value="not-an-address"[^>]*aria-invalid="true"/u);
    expect(html).toContain('data-i18n="contactEmailInvalid"');
    expect(html).toMatch(/<textarea[^>]*aria-invalid="false"[^>]*>Ten characters, at least\.<\/textarea>/u);
    expect(html).not.toContain('contactMessageShort');
    expect(html).not.toContain('disabled=');
  });

  it('says so in place of the form once sent', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(ContactView, { props: { state: SENT } });

    expect(html).toMatch(/<p[^>]*role="status"[^>]*data-i18n="contactSent"/u);
    expect(html).not.toContain('<form');
  });
});
