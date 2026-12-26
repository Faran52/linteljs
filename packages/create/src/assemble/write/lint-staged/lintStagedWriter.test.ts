import {
  describe,
  expect,
  it,
} from 'vitest';

import { lintStagedWriter } from './lintStagedWriter';

const configOf = (glob: string): string => {
  return `const config = {\n  '${glob}': check,\n  '*.{css,scss,vue,svelte}': ['stylelint --fix'],\n};\n`;
};

const SHIPPED = configOf('*.{ts,tsx,mts,cts,vue,svelte}');

describe('lintStagedWriter', () => {
  it.each([
    'vite-react',
    'vite-vue',
    'typescript',
  ])('leaves the config as it is for %s', (target) => {
    const text = lintStagedWriter(SHIPPED, target);

    expect(text).toBe(SHIPPED);
  });

  it.each([
    ['astro', 'astro'],
    ['angular-cli', 'html'],
  ])('adds the components of %s to the script glob alone', (target, extension) => {
    const text = lintStagedWriter(SHIPPED, target);
    const expected = configOf(`*.{ts,tsx,mts,cts,vue,svelte,${extension}}`);

    expect(text).toBe(expected);
  });

  it('throws when the config has lost the script glob', () => {
    const drifted = configOf('*.ts');

    const write = (): string => {
      return lintStagedWriter(drifted, 'astro');
    };

    expect(write).toThrow(
      "lint-staged.config.js no longer contains the anchor: '*.{ts,tsx,mts,cts,vue,svelte}'",
    );
  });
});
