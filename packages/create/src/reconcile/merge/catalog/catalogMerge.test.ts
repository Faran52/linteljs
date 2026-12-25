import { expect, it } from 'vitest';

import { type RangeMove } from '../../types';

import { catalogMerge } from './catalogMerge';

const moveOf = (name: string, at: string): RangeMove => {
  const move: RangeMove = {
    name,
    at,
    from: '^9.0.0',
    to: '^10.0.0',
  };

  return move;
};

it('moves the named range in the default catalog of a package.json and keeps every other byte', () => {
  const lines = [
    '{',
    '    "description": "say \\"eslint\\": {",',
    '    "workspaces": { "packages": ["apps/*", "eslint"],',
    '        "catalogs": { "catalog": { "eslint": "^9.0.0" } },',
    '        "catalog": { "vitest" : "^4.0.0", "eslint" : "^9.0.0" }',
    '    },',
    '    "devDependencies": { "eslint": "^9.0.0" }',
    '}',
  ];
  const text = lines.join('\n');

  const merged = catalogMerge(text, [moveOf('eslint', 'default')], 'package.json');
  const expected = lines
    .with(4, '        "catalog": { "vitest" : "^4.0.0", "eslint" : "^10.0.0" }')
    .join('\n');

  expect(merged).toBe(expected);
});

it('moves each range in the catalog the move names, of a YAML file, and keeps every other byte', () => {
  const lines = [
    '# mine',
    'packages: ["apps/*"]',
    'catalog:',
    "    '@linteljs/eslint-config': '^9.0.0' # held back",
    '    eslint:   "^9.0.0"',
    '',
    '    jiti: ^9.0.0   # bare\r',
    '    vitest: ^4.0.0',
    'catalogs:',
    '  legacy: { eslint: ^9.0.0, jiti: ^9.0.0 }',
  ];
  const text = lines.join('\n');

  const merged = catalogMerge(text, [
    moveOf('@linteljs/eslint-config', 'default'),
    moveOf('eslint', 'legacy'),
    moveOf('jiti', 'default'),
  ], 'pnpm-workspace.yaml');
  const expected = lines
    .with(3, "    '@linteljs/eslint-config': '^10.0.0' # held back")
    .with(6, '    jiti: ^10.0.0   # bare\r')
    .with(9, '  legacy: { eslint: ^10.0.0, jiti: ^9.0.0 }')
    .join('\n');

  expect(merged).toBe(expected);
});
