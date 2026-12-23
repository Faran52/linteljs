import { expect, it } from 'vitest';

import { bunCatalogMerge } from './bunCatalogMerge';

it('moves the named range in the default catalog alone and keeps every other byte', () => {
  const lines = [
    '{',
    '    "description": "say \\"eslint\\": {",',
    '    "workspaces": { "packages": ["apps/*", "eslint"],',
    '        "catalogs": { "catalog": { "eslint": "^9.0.0" } },',
    '        "catalog": { "vitest" : "^4.0.0", "eslint" : "^9.0.0" }',
    '    },',
    '    "catalog": { "eslint": "^9.0.0" },',
    '    "devDependencies": { "eslint": "^9.0.0" }',
    '}',
  ];
  const text = lines.join('\n');

  const merged = bunCatalogMerge(text, [{
    name: 'eslint',
    from: '^9.0.0',
    to: '^10.0.0',
  }]);
  const expected = lines
    .with(4, '        "catalog": { "vitest" : "^4.0.0", "eslint" : "^10.0.0" }')
    .join('\n');

  expect(merged).toBe(expected);
});
