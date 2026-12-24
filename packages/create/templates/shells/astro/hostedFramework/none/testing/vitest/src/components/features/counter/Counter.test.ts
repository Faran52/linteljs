// @vitest-environment node
import { experimental_AstroContainer as AstroContainer } from 'astro/container';

import Counter from './Counter.astro';

describe('Counter', () => {
  it('starts at zero, beside a button the client can translate', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Counter);

    expect(html).toMatch(/<span[^>]*data-count[^>]*>0\s*<\/span>/u);
    expect(html).toMatch(/<button[^>]*data-add[^>]*data-i18n="homeAdd"/u);
  });
});
