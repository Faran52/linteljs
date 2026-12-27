import {
  describe,
  expect,
  it,
} from 'vitest';

import { type RuleGroup, type RuleProject } from './ruleGroupUtils';
import {
  bodyOf,
  globsOf,
  titleOf,
} from './ruleTextUtils';

const groupOf = (fragments: string[], dirs: string[] = ['apps/web']): RuleGroup => {
  const projects = dirs
    .map((dir) => {
      const project: RuleProject = {
        name: dir,
        dir,
        answers: { target: 'vite-react' },
      };

      return project;
    });
  const group: RuleGroup = {
    name: 'testing.md',
    fragments,
    projects,
  };

  return group;
};

const FRAGMENTS = new Map([
  ['scoped.md', `---
paths:
  - "src/**/*.{test,spec}.{ts,tsx}"
  - "vitest.config.ts"
---

# Testing Rules

One.
`],
  ['standard.md', '## Standard\n\na <!-- when msw -->\n\nb\n'],
]);

describe('bodyOf', () => {
  it('joins the fragments with no path list and no line the answers drop', () => {
    const body = bodyOf(groupOf(['scoped.md', 'standard.md']), FRAGMENTS);

    expect(body).toBe('# Testing Rules\n\nOne.\n\n## Standard\n\nb\n');
  });

  it('keeps a path list that is not the front matter', () => {
    const sample = '# Skills\n\n---\npaths:\n  - "src/**"\n---\n';
    const body = bodyOf(groupOf(['sample.md']), new Map([['sample.md', sample]]));

    expect(body).toBe(sample);
  });

  it('refuses a fragment the templates do not carry', () => {
    const group = groupOf(['absent.md']);

    expect(() => {
      return bodyOf(group, FRAGMENTS);
    }).toThrow(new Error('no rule fragment is named absent.md'));
  });
});

describe('titleOf', () => {
  it('reads the first heading', () => {
    const title = titleOf(groupOf(['scoped.md', 'standard.md']), FRAGMENTS);

    expect(title).toBe('Testing Rules');
  });

  it('refuses a rule without one', () => {
    const group = groupOf(['standard.md']);

    expect(() => {
      return titleOf(group, FRAGMENTS);
    }).toThrow(new Error('the rule testing.md has no heading'));
  });
});

describe('globsOf', () => {
  it('spells out each brace group', () => {
    const globs = globsOf(groupOf(['scoped.md', 'standard.md']), FRAGMENTS);

    const spelled = globs.split(',');

    expect(spelled).toStrictEqual([
      'apps/web/src/**/*.test.ts',
      'apps/web/src/**/*.test.tsx',
      'apps/web/src/**/*.spec.ts',
      'apps/web/src/**/*.spec.tsx',
      'apps/web/vitest.config.ts',
    ]);
  });

  it('leaves a glob of a project at the root as it is', () => {
    const fragments = new Map([['a.md', '---\npaths:\n  - "**/*.tsx"\n---\n\n# A\n']]);
    const globs = globsOf(groupOf(['a.md'], ['.']), fragments);

    expect(globs).toBe('**/*.tsx');
  });

  it('roots each glob at every project it covers', () => {
    const fragments = new Map([['a.md', '---\npaths:\n  - "**/*.tsx"\n---\n\n# A\n']]);
    const globs = globsOf(groupOf(['a.md'], ['apps/web', 'packages/ui']), fragments);

    expect(globs).toBe('apps/web/**/*.tsx,packages/ui/**/*.tsx');
  });

  it('is empty for a rule with no path list', () => {
    const globs = globsOf(groupOf(['standard.md']), FRAGMENTS);

    expect(globs).toBe('');
  });
});
