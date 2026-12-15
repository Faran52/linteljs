import {
  describe,
  expect,
  it,
} from 'vitest';

import { type TreeWrite } from '../../../../verify/constants';

import { overriddenBy } from './workspaceUtils';

const writeOf = (path: string, content: string): TreeWrite => {
  const write: TreeWrite = {
    path,
    content,
    source: 'test',
  };

  return write;
};

describe('overriddenBy', () => {
  it('drops each write an override shares a path with, keeps the rest in order and appends the overrides', () => {
    const writes = [
      writeOf('a.ts', 'a'),
      writeOf('b.ts', 'b'),
      writeOf('c.ts', 'c'),
    ];
    const overrides = [writeOf('b.ts', 'B'), writeOf('d.ts', 'D')];
    const replaced = overriddenBy(writes, overrides);

    expect(replaced).toEqual([
      writeOf('a.ts', 'a'),
      writeOf('c.ts', 'c'),
      writeOf('b.ts', 'B'),
      writeOf('d.ts', 'D'),
    ]);
  });
});
