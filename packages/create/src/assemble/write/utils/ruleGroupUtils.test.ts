import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Answered } from '@choices/read/manifest/manifestReader';

import {
  isAtRoot,
  kindOf,
  picksOf,
  projectsWith,
  ruleGroupsOf,
  type RuleProject,
} from './ruleGroupUtils';

const projectOf = (dir: string, answers: Answered): RuleProject => {
  const project: RuleProject = {
    name: dir,
    dir,
    answers,
  };

  return project;
};

const filesOf = (projects: readonly RuleProject[]): [string, string[], string[]][] => {
  return ruleGroupsOf(projects)
    .map(({
      name,
      fragments,
      projects: held,
    }) => {
      const dirs = held
        .map(({ dir }) => {
          return dir;
        });
      const file: [string, string[], string[]] = [
        name,
        fragments,
        dirs,
      ];

      return file;
    });
};

const namesOf = (answers: Answered): string[] => {
  return filesOf([projectOf('apps/web', answers)])
    .map(([name]) => {
      return name;
    });
};

describe('projectsWith', () => {
  it('keeps the projects that picked the agent', () => {
    const web = projectOf('apps/web', { agents: ['codex', 'cursor'] });
    const site = projectOf('apps/site', { agents: ['codex'] });
    const bare = projectOf('apps/bare', {});
    const picked = projectsWith([
      web,
      site,
      bare,
    ], 'cursor');

    expect(picked).toStrictEqual([web]);
  });
});

describe('picksOf', () => {
  it.each<[string, Answered, string[]]>([
    [
      'nothing for an unanswered question',
      {},
      [],
    ],
    [
      'the one value of a choice',
      { store: 'zustand' },
      ['zustand'],
    ],
    [
      'every value of a multi',
      { store: ['a', 'b'] },
      ['a', 'b'],
    ],
  ])('gives %s', (_name, answers, expected) => {
    const picks = picksOf(answers, 'store');

    expect(picks).toStrictEqual(expected);
  });
});

it.each([
  ['.', true],
  ['apps/web', false],
])('reads whether a project in %s sits at the root', (dir, expected) => {
  const atRoot = isAtRoot(projectOf(dir, {}));

  expect(atRoot).toBe(expected);
});

describe('kindOf', () => {
  it.each([
    ['typescript', 'package'],
    ['vite-react', 'app'],
  ])('calls %s a kind of %s', (target, expected) => {
    const kind = kindOf({ target });

    expect(kind).toBe(expected);
  });
});

describe('ruleGroupsOf', () => {
  it('gives an app its framework\'s structure and testing rules over the standard ones', () => {
    const files = filesOf([projectOf('apps/web', { target: 'vite-react' })]);

    expect(files).toStrictEqual([
      [
        'type-standards.md',
        ['type-standards.md'],
        ['apps/web'],
      ],
      [
        'repo-structure.react.md',
        ['repo-structure.react.md', 'repo-structure.standard.md'],
        ['apps/web'],
      ],
      [
        'testing.react.md',
        ['testing.react.md', 'testing.standard.md'],
        ['apps/web'],
      ],
      [
        'react-state.md',
        ['react-state.md'],
        ['apps/web'],
      ],
      [
        'hooks-order.md',
        ['hooks-order.md'],
        ['apps/web'],
      ],
    ]);
  });

  it('gives a package its own structure rule alone', () => {
    const files = filesOf([projectOf('packages/core', { target: 'typescript' })]);

    expect(files).toStrictEqual([
      [
        'type-standards.md',
        ['type-standards.md'],
        ['packages/core'],
      ],
      [
        'repo-structure.package.md',
        ['repo-structure.package.md'],
        ['packages/core'],
      ],
      [
        'testing.package.md',
        ['testing.package.md', 'testing.standard.md'],
        ['packages/core'],
      ],
    ]);
  });

  it.each<[string, Answered, string[]]>([
    [
      'next',
      {},
      ['react-state.md', 'hooks-order.md'],
    ],
    [
      'expo',
      {},
      ['react-state.md', 'hooks-order.md'],
    ],
    [
      'vite-vue',
      {},
      ['vue-reactivity.md'],
    ],
    [
      'nuxt',
      {},
      ['vue-reactivity.md'],
    ],
    [
      'sveltekit',
      {},
      ['svelte-reactivity.md'],
    ],
    [
      'vite-solid',
      {},
      ['solid-reactivity.md'],
    ],
    [
      'angular-cli',
      {},
      [],
    ],
    [
      'astro',
      { hostedFramework: 'none' },
      [],
    ],
    [
      'astro',
      { hostedFramework: 'svelte' },
      ['svelte-reactivity.md'],
    ],
    [
      'vite-crx',
      { hostedFramework: 'react' },
      ['react-state.md', 'hooks-order.md'],
    ],
  ])('gives %s with %o the standard structure and its state rules', (target, answers, expected) => {
    const files = filesOf([
      projectOf('apps/web', {
        target,
        ...answers,
      }),
    ]);
    const structure = files[1]?.[1];
    const state = files
      .slice(3)
      .map(([name]) => {
        return name;
      });

    expect(structure).toContain('repo-structure.standard.md');
    expect(state).toStrictEqual(expected);
  });

  it('adds the zod rule only with zod', () => {
    const withZod = namesOf({
      target: 'typescript',
      libraries: ['es-toolkit', 'zod'],
    });
    const without = namesOf({
      target: 'typescript',
      libraries: ['es-toolkit'],
    });

    expect(withZod).toContain('type-standards-zod.md');
    expect(without).not.toContain('type-standards-zod.md');
  });

  it('adds the rule of the end-to-end runner picked, and no other', () => {
    const withPlaywright = namesOf({
      target: 'next',
      e2e: 'playwright',
    });
    const withMaestro = namesOf({
      target: 'expo',
      e2e: 'maestro',
    });

    expect(withPlaywright).toContain('testing-playwright.md');
    expect(withPlaywright).not.toContain('testing-maestro.md');
    expect(withMaestro).toContain('testing-maestro.md');
    expect(withMaestro).not.toContain('testing-playwright.md');
  });

  it('extends the type rule with relaxed\'s only under relaxed', () => {
    const [relaxed] = filesOf([
      projectOf('apps/web', {
        target: 'typescript',
        typeSafety: 'relaxed',
      }),
    ]);
    const [strict] = filesOf([
      projectOf('apps/web', {
        target: 'typescript',
        typeSafety: 'strict',
      }),
    ]);

    expect(relaxed).toStrictEqual([
      'type-standards.md',
      ['type-standards.md', 'type-standards.relaxed.md'],
      ['apps/web'],
    ]);

    expect(strict).toStrictEqual([
      'type-standards.md',
      ['type-standards.md'],
      ['apps/web'],
    ]);
  });

  it('keeps a copy per framework and shares the rest', () => {
    const files = filesOf([
      projectOf('apps/web', { target: 'vite-react' }),
      projectOf('apps/admin', { target: 'vite-react' }),
      projectOf('apps/site', { target: 'nuxt' }),
    ]);
    const held = files
      .map((file) => {
        const holders: [string, string[]] = [file[0], file[2]];

        return holders;
      });

    expect(held).toStrictEqual([
      ['type-standards.md', [
        'apps/web',
        'apps/admin',
        'apps/site',
      ]],
      ['repo-structure.react.md', ['apps/web', 'apps/admin']],
      ['testing.react.md', ['apps/web', 'apps/admin']],
      ['react-state.md', ['apps/web', 'apps/admin']],
      ['hooks-order.md', ['apps/web', 'apps/admin']],
      ['repo-structure.nuxt.md', ['apps/site']],
      ['testing.nuxt.md', ['apps/site']],
      ['vue-reactivity.md', ['apps/site']],
    ]);
  });

  it.each<[string, Answered]>([
    ['demo', { target: 'demo' }],
    ['undefined', {}],
  ])('refuses the target %s, which has no rules', (target, answers) => {
    expect(() => {
      return ruleGroupsOf([projectOf('apps/web', answers)]);
    }).toThrow(new TypeError(`no rules are written for the target ${target}`));
  });
});
