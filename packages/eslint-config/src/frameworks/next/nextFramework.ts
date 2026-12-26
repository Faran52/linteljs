import nextPlugin from '@next/eslint-plugin-next';

import { NEXT_GROUP, SCRIPT_FILES } from '../../config/constants';

import type { Layer } from '../../types';

// Not `eslint-config-next`: its bundled `eslint-plugin-react` throws on ESLint 10.

export const nextGroup: string[] = NEXT_GROUP;

const BUILD_OUTPUT = [
  '.next/**',
  'out/**',
  'build/**',
  'next-env.d.ts',
];

export const next = (): Layer => {
  const layer: Layer = [
    {
      name: 'linteljs/next/rules',
      files: SCRIPT_FILES,
      plugins: { '@next/next': nextPlugin },
      rules: {
        ...nextPlugin.configs['core-web-vitals'].rules,

        // `next/image` renders an `img`. The rest are the rule's defaults, which naming any element replaces.
        'jsx-a11y-x/alt-text': ['error', {
          elements: [
            'img',
            'object',
            'area',
            'input[type="image"]',
          ],
          img: ['Image'],
        }],
      },
    },

    {
      // A name Next reads, which no naming convention spells.
      name: 'linteljs/next/convention-filenames',
      files: ['**/instrumentation-client.ts'],
      rules: {
        'check-file/filename-naming-convention': 'off',
      },
    },
    {
      name: 'linteljs/next/ignores',
      ignores: BUILD_OUTPUT,
    },
  ];

  return layer;
};

export default next;
