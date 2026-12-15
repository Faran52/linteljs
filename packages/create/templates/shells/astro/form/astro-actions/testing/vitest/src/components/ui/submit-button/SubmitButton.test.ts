// @vitest-environment node
import { experimental_AstroContainer as AstroContainer } from 'astro/container';

import SubmitButton from './SubmitButton.astro';

describe('SubmitButton', () => {
  it('submits, under a label the client can translate', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(SubmitButton, { props: { labelKey: 'contactSend' } });

    expect(html).toMatch(/<button[^>]*type="submit"[^>]*data-i18n="contactSend"[^>]*>Send/u);
    expect(html).not.toContain('disabled=');
  });
});
