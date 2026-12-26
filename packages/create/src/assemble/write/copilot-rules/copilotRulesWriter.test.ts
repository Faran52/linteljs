import {
  describe,
  expect,
  it,
} from 'vitest';

import { type RuleProject } from '../utils/ruleGroupUtils';

import { copilotRulesWriter } from './copilotRulesWriter';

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

describe('copilotRulesWriter', () => {
  it('writes each rule whole, under the files it applies to', () => {
    const files = copilotRulesWriter([projectOf('packages/ui', ['copilot'])], FRAGMENTS);

    expect(files).toStrictEqual([
      {
        path: '.github/instructions/linteljs-type-standards.instructions.md',
        content: '---\napplyTo: "**"\n---\n\n# Types\n\nOne.\n',
      },
      {
        path: '.github/instructions/linteljs-repo-structure.package.instructions.md',
        content: '---\napplyTo: "packages/ui/src/**/*.ts,packages/ui/tsconfig.json"\n---\n\n# Structure\n',
      },
      {
        path: '.github/instructions/linteljs-testing.package.instructions.md',
        content: '---\napplyTo: "packages/ui/**/*.test.ts,packages/ui/**/*.spec.ts"\n---\n\n# Testing\n\n## Standard\n',
      },
    ]);
  });

  it('roots the globs at every project that picked it', () => {
    const projects = [
      projectOf('packages/ui', ['copilot']),
      projectOf('packages/api', ['copilot']),
      projectOf('packages/cli', ['codex']),
    ];
    const structure = copilotRulesWriter(projects, FRAGMENTS)
      .find(({ path }) => {
        return path === '.github/instructions/linteljs-repo-structure.package.instructions.md';
      });

    expect(structure?.content).toContain(`applyTo: "${ROOTED}"`);
  });

  it('writes none where it is not picked', () => {
    const files = copilotRulesWriter([projectOf('packages/ui', ['codex'])], FRAGMENTS);

    expect(files).toStrictEqual([]);
  });
});
