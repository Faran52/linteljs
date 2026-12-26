import {
  readdir,
  readFile,
} from 'node:fs/promises';
import { join } from 'node:path';

import {
  beforeAll,
  describe,
  expect,
  it,
} from 'vitest';

import { TEMPLATES_ROOT } from '@disk';

import { type RuleProject } from '../utils/ruleGroupUtils';

import { ruleReferencesWriter } from './ruleReferencesWriter';

const REFERENCES = 'plugins/linteljs/skills/linteljs/references';

const PACKAGE: RuleProject = {
  name: 'demo',
  dir: 'packages/demo',
  answers: { target: 'typescript' },
};

const FRAGMENTS = new Map([
  ['type-standards.md', '---\npaths:\n  - "src/**"\n  - "test/**"\n---\n\n# Types\n\nOne.\n'],
  ['type-standards.relaxed.md', '## Relaxed\n\nTwo.\n'],
  ['repo-structure.package.md', '# Structure\n\na <!-- when msw -->\n\nb\n'],
  ['testing.package.md', '# Testing\n'],
  ['testing.standard.md', '## Standard\n'],
]);

const TARGETS = [
  'vite-react',
  'next',
  'vite-vue',
  'nuxt',
  'sveltekit',
  'vite-solid',
  'astro',
  'angular-cli',
  'vite-crx',
  'expo',
  'typescript',
];

describe('ruleReferencesWriter', () => {
  it('joins each rule\'s fragments under the references of the skill, with no path list', () => {
    const references = ruleReferencesWriter([
      {
        ...PACKAGE,
        answers: {
          target: 'typescript',
          typeSafety: 'relaxed',
        },
      },
    ], FRAGMENTS);

    expect(references).toStrictEqual([
      {
        path: `${REFERENCES}/type-standards.md`,
        content: '# Types\n\nOne.\n\n## Relaxed\n\nTwo.\n',
      },
      {
        path: `${REFERENCES}/repo-structure.package.md`,
        content: '# Structure\n\nb\n',
      },
      {
        path: `${REFERENCES}/testing.package.md`,
        content: '# Testing\n\n## Standard\n',
      },
    ]);
  });

  it('refuses a fragment the templates do not carry', () => {
    const none = new Map<string, string>();

    expect(() => {
      return ruleReferencesWriter([PACKAGE], none);
    }).toThrow(new Error('no rule fragment is named type-standards.md'));
  });
});

describe('the shipped rule fragments', () => {
  const shipped = new Map<string, string>();

  beforeAll(async () => {
    const root = join(TEMPLATES_ROOT, 'fragments/claude-rules');

    const names = await readdir(root);

    for (const name of names) {
      const text = await readFile(join(root, name), 'utf8');

      shipped.set(name, text);
    }
  });

  it.each(TARGETS)('write %s rules with no marker left', (target) => {
    const project: RuleProject = {
      name: 'demo',
      dir: 'apps/demo',
      answers: {
        target,
        typeSafety: 'relaxed',
        libraries: ['zod'],
      },
    };
    const references = ruleReferencesWriter([project], shipped);
    const marked = references
      .filter(({ content }) => {
        return content.includes('<!-- when') || content.startsWith('---');
      });

    expect(references.length).toBeGreaterThan(3);
    expect(marked).toStrictEqual([]);
  });

  it.each(TARGETS)('are the files the skill points %s at', async (target) => {
    const skill = await readFile(join(TEMPLATES_ROOT, 'project', REFERENCES, '../SKILL.md'), 'utf8');
    const pointers = [...skill.matchAll(/`references\/(?<name>[^`]+)`/gu)];
    const references = ruleReferencesWriter([
      {
        name: 'demo',
        dir: 'apps/demo',
        answers: {
          target,
          libraries: ['zod'],
        },
      },
    ], shipped);
    const files = references
      .map(({ path }) => {
        return path
          .slice(REFERENCES.length + 1)
          .replace(/\.[a-z-]+\.md$/u, '.<framework>.md');
      });
    const named = pointers
      .map(({ groups }) => {
        return groups?.['name'];
      });

    expect(named).toHaveLength(4);
    expect(files).toEqual(expect.arrayContaining(named));
  });

  it('write two frameworks one rule each, and scope what they share', () => {
    const projects: RuleProject[] = [
      {
        name: 'web',
        dir: 'apps/web',
        answers: {
          target: 'vite-react',
          libraries: ['es-toolkit'],
        },
      },
      {
        name: 'site',
        dir: 'apps/site',
        answers: { target: 'nuxt' },
      },
    ];
    const references = ruleReferencesWriter(projects, shipped);
    const names = references
      .map(({ path }) => {
        return path.slice(REFERENCES.length + 1);
      });
    const types = references
      .find(({ path }) => {
        return path.endsWith('/type-standards.md');
      });

    expect(names).toStrictEqual([
      'type-standards.md',
      'repo-structure.react.md',
      'testing.react.md',
      'react-state.md',
      'hooks-order.md',
      'repo-structure.nuxt.md',
      'testing.nuxt.md',
      'vue-reactivity.md',
    ]);

    expect(types?.content).toContain('`apps/web` only: ');
  });
});
