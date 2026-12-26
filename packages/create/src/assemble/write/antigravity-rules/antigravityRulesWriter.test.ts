import {
  describe,
  expect,
  it,
} from 'vitest';

import { type RuleProject } from '../utils/ruleGroupUtils';

import { antigravityRulesWriter } from './antigravityRulesWriter';

const FRAGMENTS = new Map([
  ['type-standards.md', '# Types\n\nOne.\n'],
  ['repo-structure.package.md', '---\npaths:\n  - "src/**/*.ts"\n  - "tsconfig.json"\n---\n\n# Structure\n'],
  ['testing.package.md', '---\npaths:\n  - "**/*.{test,spec}.ts"\n---\n\n# Testing\n'],
  ['testing.standard.md', '## Standard\n'],
]);

const ROOTED = [
  'packages/ui/src/**/*.ts',
  'packages/api/src/**/*.ts',
  'packages/ui/tsconfig.json',
  'packages/api/tsconfig.json',
]
  .join(',');

const projectOf = (dir: string, agents: string[]): RuleProject => {
  const project: RuleProject = {
    name: dir,
    dir,
    answers: {
      target: 'typescript',
      agents,
    },
  };

  return project;
};

describe('antigravityRulesWriter', () => {
  it('writes each rule whole, with the trigger it needs', () => {
    const files = antigravityRulesWriter([projectOf('packages/ui', ['antigravity'])], FRAGMENTS);

    expect(files).toStrictEqual([
      {
        path: '.agents/rules/linteljs-type-standards.md',
        content: '---\ntrigger: always_on\n---\n\n# Types\n\nOne.\n',
      },
      {
        path: '.agents/rules/linteljs-repo-structure.package.md',
        content: '---\ntrigger: glob\nglobs: "packages/ui/src/**/*.ts,packages/ui/tsconfig.json"\n---\n\n# Structure\n',
      },
      {
        path: '.agents/rules/linteljs-testing.package.md',
        content: [
          '---',
          'trigger: glob',
          'globs: "packages/ui/**/*.test.ts,packages/ui/**/*.spec.ts"',
          '---\n',
          '# Testing\n',
          '## Standard\n',
        ].join('\n'),
      },
    ]);
  });

  it('roots the globs at every project that picked it', () => {
    const projects = [
      projectOf('packages/ui', ['antigravity']),
      projectOf('packages/api', ['antigravity']),
      projectOf('packages/cli', ['codex']),
    ];
    const structure = antigravityRulesWriter(projects, FRAGMENTS)
      .find(({ path }) => {
        return path === '.agents/rules/linteljs-repo-structure.package.md';
      });

    expect(structure?.content).toContain(`globs: "${ROOTED}"`);
  });

  it('writes none where it is not picked', () => {
    const files = antigravityRulesWriter([projectOf('packages/ui', ['codex'])], FRAGMENTS);

    expect(files).toStrictEqual([]);
  });
});
