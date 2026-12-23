import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Tree } from '../../constants';

import { checksRun } from './checksRun';

const TREE: Tree = {
  writes: [
    {
      path: 'src/main.ts',
      content: "import { gone } from './gone';\n",
      source: 'base/src/main.ts',
    },
    {
      path: 'README.md',
      content: '# linteljs-project-name\n',
      source: 'base/README.md',
    },
    {
      path: 'README.md',
      content: '# app\n',
      source: 'testing/vitest/README.md',
    },
  ],
  projects: [
    {
      dir: '.',
      shares: [
        {
          source: 'base',
          share: {
            framework: 'react',
            scripts: { 'lint:types': 'node scripts/check.ts src' },
          },
        },
        {
          source: 'testing/vitest',
          share: { framework: 'vue' },
        },
      ],
    },
  ],
};

describe('checksRun', () => {
  it('runs every check, in a fixed order', () => {
    const findings = checksRun(TREE);

    expect(findings).toEqual([
      {
        check: 'missing-file',
        path: 'scripts/check.ts',
        detail: 'named by script lint:types, absent from the tree',
      },
      {
        check: 'name-token',
        path: 'README.md',
        detail: 'still holds linteljs-project-name, from base/README.md',
      },
      {
        check: 'path-collision',
        path: 'README.md',
        detail: 'written by base/README.md, testing/vitest/README.md',
      },
      {
        check: 'share-clash',
        path: 'testing/vitest',
        detail: 'framework is "react" in one drawer and "vue" in another',
      },
      {
        check: 'unresolved-import',
        path: 'src/main.ts',
        detail: './gone resolves to no placed file and no declared dependency',
      },
    ]);
  });
});
