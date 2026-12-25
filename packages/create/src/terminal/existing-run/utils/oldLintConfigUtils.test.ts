import { expect, it } from 'vitest';

import { type World } from '@reconcile/types';

import { oldLintConfigNoticesOf } from './oldLintConfigUtils';

const noticesOf = (manifest: object, tracked: readonly string[]): string[] => {
  const text = JSON.stringify(manifest);
  const world: World = new Map([['package.json', text]]);

  return oldLintConfigNoticesOf(world, tracked);
};

it('names each eslintrc config, in a file or in package.json', () => {
  const notices = noticesOf({ eslintConfig: { extends: 'react-app' } }, [
    '.eslintrc',
    'src/.eslintrc.json',
    'docs/my.eslintrc.md/a.ts',
  ]);

  expect(notices).toStrictEqual([
    'eslint.config.ts takes the place of .eslintrc, src/.eslintrc.json, the eslintConfig field of package.json, '
    + 'which may extend a package that is gone: carry over the rules you still want, then delete it.',
  ]);
});

it('says nothing where there is none', () => {
  const notices = noticesOf({ name: 'app' }, [
    '.eslintignore',
    '.eslintrc.json.bak',
    'eslint.config.js',
  ]);

  expect(notices).toStrictEqual([]);
});
