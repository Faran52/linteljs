import {
  describe,
  expect,
  it,
} from 'vitest';

import { gitignoreMerge } from './gitignoreMerge';

describe('gitignoreMerge', () => {
  it('keeps the file lines, then adds each Tree line it lacks in Tree order', () => {
    const merged = gitignoreMerge('dist\n\n# mine\nnode_modules\n', 'node_modules\ncoverage\ndist\n.env\n');

    expect(merged).toBe('dist\n\n# mine\nnode_modules\ncoverage\n.env\n');
  });

  it('writes the Tree lines into an empty file', () => {
    const merged = gitignoreMerge('', 'dist\ncoverage\n');

    expect(merged).toBe('dist\ncoverage\n');
  });

  it('ends a file that lacked a final newline with one', () => {
    const merged = gitignoreMerge('dist', 'dist\n');

    expect(merged).toBe('dist\n');
  });

  it('adds no blank line from the Tree', () => {
    const merged = gitignoreMerge('dist\n', '\ncoverage\n');

    expect(merged).toBe('dist\ncoverage\n');
  });
});
