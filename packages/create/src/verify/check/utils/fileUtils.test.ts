import {
  expect,
  it,
} from 'vitest';

import { isFile } from './fileUtils';

const files = new Map([
  ['src/config.json', '{}'],
  ['src/button.tsx', ''],
  ['src/ui/index.ts', ''],
  ['src/page.ts', ''],
]);

it('finds the path itself, an added extension, an index file and a .js spelling of a TypeScript source', () => {
  const found = [
    'src/config.json',
    'src/button',
    './src/ui',
    'src/page.js',
  ]
    .map((base) => {
      return isFile(files, base);
    });

  expect(found).toEqual([
    true,
    true,
    true,
    true,
  ]);
});

it('finds nothing for a path the files lack', () => {
  const found = isFile(files, 'src/missing');

  expect(found).toBe(false);
});
