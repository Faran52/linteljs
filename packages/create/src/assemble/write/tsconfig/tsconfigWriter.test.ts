import { expect, it } from 'vitest';

import { tsconfigWriter } from './tsconfigWriter';

it('writes the folded tsconfig as two-space JSON with a final newline', () => {
  const text = tsconfigWriter({ tsconfig: {
    extends: 'astro/tsconfigs/strict',
    compilerOptions: {
      types: ['node'],
      paths: { '@ui/*': ['./src/components/ui/*'] },
    },
    include: ['**/*.ts'],
  } });

  const expected = [
    '{',
    '  "extends": "astro/tsconfigs/strict",',
    '  "compilerOptions": {',
    '    "types": [',
    '      "node"',
    '    ],',
    '    "paths": {',
    '      "@ui/*": [',
    '        "./src/components/ui/*"',
    '      ]',
    '    }',
    '  },',
    '  "include": [',
    '    "**/*.ts"',
    '  ]',
    '}',
    '',
  ].join('\n');

  expect(text).toBe(expected);
});
