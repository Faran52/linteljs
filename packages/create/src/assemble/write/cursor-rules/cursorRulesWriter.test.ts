import {
  describe,
  expect,
  it,
} from 'vitest';

import { type RuleProject } from '../utils/ruleGroupUtils';

import { cursorRulesWriter } from './cursorRulesWriter';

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

const REFERENCES = 'plugins/linteljs/skills/linteljs/references';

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

describe('cursorRulesWriter', () => {
  it('names the reference of each rule, under the files it applies to', () => {
    const files = cursorRulesWriter([projectOf('.', ['cursor'])], FRAGMENTS);

    expect(files).toStrictEqual([
      {
        path: '.cursor/rules/linteljs-type-standards.mdc',
        content: [
          '---',
          'description: Types',
          'alwaysApply: true',
          '---',
          '',
          `Read \`@${REFERENCES}/type-standards.md\` before editing, and follow it.`,
          '',
        ]
          .join('\n'),
      },
      {
        path: '.cursor/rules/linteljs-repo-structure.mdc',
        content: [
          '---',
          'description: Structure',
          'globs: src/**/*.ts,tsconfig.json',
          'alwaysApply: false',
          '---',
          '',
          `Read \`@${REFERENCES}/repo-structure.md\` before editing, and follow it.`,
          '',
        ]
          .join('\n'),
      },
      {
        path: '.cursor/rules/linteljs-testing.mdc',
        content: [
          '---',
          'description: Testing',
          'globs: **/*.test.ts,**/*.spec.ts',
          'alwaysApply: false',
          '---',
          '',
          `Read \`@${REFERENCES}/testing.md\` before editing, and follow it.`,
          '',
        ]
          .join('\n'),
      },
    ]);
  });

  it('roots the globs of a monorepo at the projects that picked it', () => {
    const projects = [
      projectOf('packages/ui', ['cursor']),
      projectOf('packages/api', ['cursor']),
      projectOf('packages/cli', ['codex']),
    ];
    const structure = cursorRulesWriter(projects, FRAGMENTS)
      .find(({ path }) => {
        return path === '.cursor/rules/linteljs-repo-structure.package.mdc';
      });

    expect(structure?.content).toContain(`globs: ${ROOTED}`);
  });

  it('writes none where it is not picked', () => {
    const files = cursorRulesWriter([projectOf('.', ['codex'])], FRAGMENTS);

    expect(files).toStrictEqual([]);
  });
});
