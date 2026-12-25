import { expect, it } from 'vitest';

import { unjudgedNoticesOf } from './unjudgedNoticeUtils';

it('names every config in one notice, with both ways on', () => {
  const notices = unjudgedNoticesOf(['tsconfig.json', 'apps/web/tsconfig.json']);

  expect(notices).toStrictEqual([
    'Nothing says which TypeScript this project was on: the range it lists names no version, and node_modules'
    + ' has none. TypeScript 6 changed defaults that may matter to tsconfig.json, apps/web/tsconfig.json, which'
    + ' this run could not check for them. Undo this run, install the current dependencies and run it again, or'
    + ' check against the TypeScript 6 release notes.',
  ]);
});

it('says nothing where every config was judged', () => {
  const notices = unjudgedNoticesOf([]);

  expect(notices).toStrictEqual([]);
});
