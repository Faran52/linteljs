import {
  describe,
  expect,
  it,
} from 'vitest';

import { codexMarketplaceMerge } from './codexMarketplaceMerge';

const PATH = '.agents/plugins/marketplace.json';

const OURS = {
  name: 'linteljs',
  source: { path: './plugins/linteljs' },
  policy: { installation: 'INSTALLED_BY_DEFAULT' },
};

const textOf = (settings: object): string => {
  return `${JSON.stringify(settings, null, 2)}\n`;
};

const TREE = textOf({
  name: 'linteljs',
  plugins: [OURS],
});

describe('codexMarketplaceMerge', () => {
  it('keeps the name and the plugins of the project, ours after them', () => {
    const own = [
      { name: 'own' },
      'text',
      null,
    ];
    const world = textOf({
      name: 'team',
      plugins: own,
    });
    const merged = codexMarketplaceMerge(world, TREE, PATH);
    const expected = textOf({
      name: 'team',
      plugins: [...own, OURS],
    });

    expect(merged).toBe(expected);
  });

  it('keeps the policy the project gave our plugin, and takes its source from the Tree', () => {
    const own = {
      name: 'linteljs',
      source: { path: './old' },
      policy: { installation: 'AVAILABLE' },
    };
    const world = textOf({
      name: 'linteljs',
      plugins: [own, { name: 'own' }],
    });
    const merged = codexMarketplaceMerge(world, TREE, PATH);
    const expected = textOf({
      name: 'linteljs',
      plugins: [
        {
          ...own,
          source: OURS.source,
        },
        { name: 'own' },
      ],
    });

    expect(merged).toBe(expected);
  });

  it('keeps the bytes of a file that lists ours already', () => {
    const world = JSON.stringify(JSON.parse(TREE));
    const merged = codexMarketplaceMerge(world, TREE, PATH);

    expect(merged).toBe(world);
  });

  it('refuses plugins that are no list', () => {
    expect(() => {
      return codexMarketplaceMerge('{"plugins":{}}', TREE, PATH);
    }).toThrow(new TypeError('plugins in .agents/plugins/marketplace.json must hold a list'));
  });
});
