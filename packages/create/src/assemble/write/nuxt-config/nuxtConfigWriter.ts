import { isString } from 'es-toolkit';

import { quote } from '../../utils/quoteUtils';
import {
  type Share,
  shareOf,
  stringsOf,
} from '../../utils/shareUtils';

import {
  CSS_PARTS,
  HEAD,
  MODULES,
  STYLING_PARTS,
  type StylingParts,
} from './constants';

const stylingPartsOf = (share: Share): StylingParts => {
  const { styling } = shareOf(share, 'eslint');

  if (styling === undefined) {
    return CSS_PARTS;
  }

  const parts = isString(styling) ? STYLING_PARTS[styling] : undefined;

  if (parts === undefined) {
    throw new Error(`nuxt.config.ts has no parts for styling ${JSON.stringify(styling)}`);
  }

  return parts;
};

// Both spellings: Vite resolves by prefix, TypeScript by pattern.
const aliasLinesOf = (paths: Share, pattern: string): string[] => {
  const [directory, ...others] = stringsOf(paths, pattern);

  if (directory === undefined || others.length > 0 || !pattern.endsWith('/*') || !directory.endsWith('/*')) {
    throw new Error(`tsconfig path ${pattern} must map one /* pattern to one /* directory`);
  }

  const wildcardRoot = directory.replace('./', '');
  const prefix = pattern.replace('/*', '');
  const root = wildcardRoot.replace('/*', '');
  const lines = [
    `    ${quote(prefix)}: join(import.meta.dirname, ${quote(root)}),`,
    `    ${quote(pattern)}: join(import.meta.dirname, ${quote(wildcardRoot)}),`,
  ];

  return lines;
};

const moduleLinesOf = (share: Share): string[] => {
  const dependencies = stringsOf(share, 'dependencies');
  const names = MODULES
    .filter((name) => {
      return dependencies.includes(name);
    })
    .map(quote);
  const lines = names.length === 0 ? [] : [`  modules: [${names.join(', ')}],`];

  return lines;
};

export const nuxtConfigWriter = (share: Share): string => {
  const {
    imports,
    declarations,
    development,
    vite,
  } = stylingPartsOf(share);
  const compilerOptions = shareOf(shareOf(share, 'tsconfig'), 'compilerOptions');
  const paths = shareOf(compilerOptions, 'paths');
  const aliases = Object.keys(paths)
    .flatMap((pattern) => {
      return aliasLinesOf(paths, pattern);
    });
  const declared = declarations.length === 0 ? [] : [...declarations, ''];

  const source = [
    'import { join } from \'node:path\';',
    '',
    ...imports,
    '',
    ...declared,
    'export default defineNuxtConfig({',
    ...moduleLinesOf(share),
    ...HEAD,
    ...development,
    '  css: [\'~/styles/main.css\'],',
    '  // Merged into the paths Nuxt generates, which is what keeps its own `#` aliases resolving alongside these.',
    '  alias: {',
    ...aliases,
    '  },',
    ...vite,
    '});',
    '',
  ].join('\n');

  return source;
};
