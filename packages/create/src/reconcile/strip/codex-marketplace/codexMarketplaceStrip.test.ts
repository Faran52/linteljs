import {
  describe,
  expect,
  it,
} from 'vitest';

import { codexMarketplaceStrip } from './codexMarketplaceStrip';

const PATH = '.agents/plugins/marketplace.json';

const HEAD = {
  name: 'linteljs',
  interface: { displayName: 'LintelJS project plugins' },
};

const OURS = {
  name: 'linteljs',
  source: { source: 'local' },
};

const OWN = { name: 'own' };

const textOf = (marketplace: object): string => {
  return `${JSON.stringify(marketplace, null, 2)}\n`;
};

describe('codexMarketplaceStrip', () => {
  it('answers null for a file that lists ours alone', () => {
    const world = textOf({
      ...HEAD,
      plugins: [OURS],
    });
    const stripped = codexMarketplaceStrip(world, PATH);

    expect(stripped).toBeNull();
  });

  it('keeps the plugins of the project, and the marketplace they are listed in', () => {
    const world = textOf({
      ...HEAD,
      plugins: [
        OWN,
        OURS,
        null,
      ],
    });
    const stripped = codexMarketplaceStrip(world, PATH);
    const expected = textOf({
      ...HEAD,
      plugins: [OWN, null],
    });

    expect(stripped).toBe(expected);
  });

  it('keeps a marketplace the project named, with an empty list', () => {
    const world = textOf({
      name: 'mine',
      plugins: [OURS],
    });
    const stripped = codexMarketplaceStrip(world, PATH);
    const expected = textOf({
      name: 'mine',
      plugins: [],
    });

    expect(stripped).toBe(expected);
  });

  it.each([
    '{"name":"linteljs","plugins":[]}',
    '{"plugins":[{"name":"own"}]}',
    '{"name":"linteljs"}',
  ])('keeps the bytes of %s, which lists none of ours', (world) => {
    const stripped = codexMarketplaceStrip(world, PATH);

    expect(stripped).toBe(world);
  });
});
