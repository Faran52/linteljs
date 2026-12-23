import { expect, it } from 'vitest';

import { pnpmCatalogMerge } from './pnpmCatalogMerge';

it('moves the named ranges alone and keeps every other byte', () => {
  const lines = [
    '# mine',
    'packages: ["apps/*"]',
    'catalog:',
    "    '@linteljs/eslint-config': '^1.0.0' # held back",
    '    eslint:   "^9.0.0"',
    '',
    '    jiti: ^2.0.0   # bare\r',
    '    vitest: ^4.0.0',
    'catalogs:',
    '  legacy:',
    '    eslint: "^9.0.0"',
  ];
  const text = lines.join('\n');

  const merged = pnpmCatalogMerge(text, [
    {
      name: '@linteljs/eslint-config',
      from: '^1.0.0',
      to: '^2.0.0',
    },
    {
      name: 'eslint',
      from: '^9.0.0',
      to: '^10.0.0',
    },
    {
      name: 'jiti',
      from: '^2.0.0',
      to: '^2.7.0',
    },
  ]);
  const expected = lines
    .with(3, "    '@linteljs/eslint-config': '^2.0.0' # held back")
    .with(4, '    eslint:   "^10.0.0"')
    .with(6, '    jiti: ^2.7.0   # bare\r')
    .join('\n');

  expect(merged).toBe(expected);
});
