import { join } from 'node:path';

import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Drawn } from '../../read/drawer/drawerReader';

import { drawersMerge } from './drawersMerge';

const drawnOf = (name: string, paths: string[], share: Drawn['share']): Drawn => {
  const files = paths
    .map((path) => {
      const file = {
        path,
        source: join(name, path),
      };

      return file;
    });
  const drawn: Drawn = {
    name,
    files,
    share,
  };

  return drawn;
};

describe('drawersMerge', () => {
  it('joins the files in order and folds the shares', () => {
    const merged = drawersMerge([
      drawnOf('a', ['x.ts'], { package: { dependencies: { react: '^19.0.0' } } }),
      drawnOf('b', ['y.ts'], { package: { devDependencies: { vitest: '^4.0.0' } } }),
    ]);
    const paths = merged.files
      .map((file) => {
        return file.path;
      });

    expect(paths).toEqual(['x.ts', 'y.ts']);

    expect(merged.share).toEqual({
      package: {
        dependencies: { react: '^19.0.0' },
        devDependencies: { vitest: '^4.0.0' },
      },
    });
  });

  it('refuses a path two drawers hold, naming both', () => {
    const merging = (): void => {
      drawersMerge([drawnOf('a', ['x.ts'], {}), drawnOf('b', ['x.ts'], {})]);
    };

    expect(merging).toThrow('x.ts is in both a and b');
  });
});
