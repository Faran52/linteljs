import stylistic from '@stylistic/eslint-plugin';
import betterTailwindcss from 'eslint-plugin-better-tailwindcss';

import { MAX_LEN, SCRIPT_AND_SFC_FILES } from '../../config/constants';
import { presetOf } from '../../utils/presetUtils';

import type { Layer } from '../../types';

// `.astro` named here, as in `stylex()`: only an Astro project has one to lint.
const TAILWIND_FILES = [...SCRIPT_AND_SFC_FILES, '**/*.astro'];

const STRING = String.raw`(?:'[^']*'|"[^"]*")`;

// Matches a line that fits once its strings are left out, so long code is still reported.
// It covers the long attribute `base` exempts.
const CLASS_STRING_LINE = String.raw`^(?:${STRING}*[^'"]){0,${String(MAX_LEN.code)}}${STRING}*$`;

// Without `entryPoint` every theme rule warns once per class string. `templates` are the globs of an HTML-like file
// another layer parses, Angular's `**/*.html`.
export const tailwind = (entryPoint?: string, templates: string[] = []): Layer => {
  const files = [...TAILWIND_FILES, ...templates];
  const layer: Layer = [
    ...presetOf(betterTailwindcss.configs.recommended, 'better-tailwindcss/recommended', files),
    {
      name: 'linteljs/tailwind/rules',
      files,
      ...(entryPoint === undefined ? {} : { settings: { 'better-tailwindcss': { entryPoint } } }),
      rules: {
        // create-vite's own template classes trip it.
        'better-tailwindcss/no-unknown-classes': 'off',
      },
    },
    {
      name: 'linteljs/tailwind/styles',
      files: ['**/*.styles.ts'],
      plugins: { '@stylistic': stylistic },
      rules: {
        '@stylistic/max-len': ['error', {
          ...MAX_LEN,
          ignorePattern: CLASS_STRING_LINE,
        }],
      },
    },
  ];

  return layer;
};

export default tailwind;
