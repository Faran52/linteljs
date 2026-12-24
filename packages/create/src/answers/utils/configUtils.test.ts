import { omit, pick } from 'es-toolkit';

import {
  CONFIG_SCHEMA_URL,
  CURRENT_SCHEMA_VERSION,
  WORKSPACE_KEYS,
} from '../constants';

import { parseLinteljsConfig } from './configUtils';
import { projectAnswersOf, workspaceConfigOf } from './projectUtils';

import type { Answers, TargetId } from '@config/types';
import type { AnswerKey } from '@config/vocabulary';
import type { ShellOffers } from '../types';

interface ConfigOverrides {
  $schema?: string;
  target?: string | undefined;
  testing?: string;
  e2e?: string;
  stories?: string;
  packageManager?: string;
  browser?: string;
  hostedFramework?: string;
  surfaces?: string[];
  libraries?: string | (string | string[])[];
  styling?: string;
  data?: string;
  form?: string;
  router?: string;
  store?: boolean | string;
  typeSafety?: string;
  agents?: string | string[] | undefined;
  plugins?: string | (string | number)[];
  unexpected?: boolean | object;
  typescript?: boolean;
  nodeVersion?: string | undefined;
}

const TARGET_CHOICES = [
  'target must be one of: vite-react, next, vite-vue, nuxt, sveltekit,',
  'vite-solid, angular-cli, astro, vite-crx, expo',
].join(' ');

const ANSWERS: Answers = {
  target: 'vite-react',
  layout: 'single',
  testing: 'vitest',
  packageManager: 'pnpm',
  packageManagerVersion: '12.9.0',
  nodeVersion: '26.0.0',
  libraries: [],
  typeSafety: 'strict',
  agents: [],
  plugins: [],
};

const v2 = (fields: object): object => {
  return workspaceConfigOf([[{ ...fields }, 'app']]);
};

// What each shell offers, as far as the cases below need; a target missing here is held to nothing.
const OFFERS: Partial<Record<TargetId, ShellOffers>> = {
  'vite-react': {
    offered: {
      testing: ['vitest'],
      e2e: ['none', 'playwright'],
      router: ['react-router', 'tanstack-router'],
      surfaces: [],
      hostedFramework: [],
    },
    defaults: { store: 'zustand' },
    required: [],
  },
  'expo': {
    offered: {
      testing: ['jest'],
      e2e: ['maestro', 'none'],
    },
    defaults: {},
    required: [],
  },
  'angular-cli': {
    offered: { styling: ['css', 'tailwind'] },
    defaults: { store: 'ngrx-signals' },
    required: [],
  },
  'vite-vue': {
    offered: { router: [] },
    defaults: { store: 'pinia' },
    required: [],
  },
};

const UNCHECKED: ShellOffers = {
  offered: {},
  defaults: {},
  required: [],
};

const offersOf = (target: TargetId): ShellOffers => {
  return OFFERS[target] ?? UNCHECKED;
};

const answersOf = (text: string): Answers => {
  const parsed = parseLinteljsConfig(text, offersOf);

  return projectAnswersOf(parsed, parsed.projects[0]);
};

const emit = (answers: Answers): string => {
  const body = v2(answers);

  return JSON.stringify(body);
};

const config = (overrides: ConfigOverrides = {}): string => {
  const body = v2({
    ...ANSWERS,
    ...overrides,
  });

  return JSON.stringify(body);
};

describe('parseLinteljsConfig', () => {
  it('reads the current envelope and every answer', () => {
    const actual = answersOf(emit(ANSWERS));
    const expected = {
      ...ANSWERS,
    };

    expect(actual)
      .toStrictEqual(expected);
  });

  it('fills no extension axis a config leaves out', () => {
    const withoutAxes = JSON.stringify(v2({
      ...ANSWERS,
      target: 'vite-crx',
    }));

    const config = answersOf(withoutAxes);

    expect(config.browser).toBeUndefined();
    expect(config.hostedFramework).toBeUndefined();
    expect(config.surfaces).toBeUndefined();
  });

  it('leaves libraries absent where a config has none', () => {
    const withoutLibraries = omit(ANSWERS, ['libraries']);
    const configText = JSON.stringify(v2(withoutLibraries));
    const parsed = answersOf(configText);

    expect(parsed).not.toHaveProperty('libraries');
  });

  it('round-trips all three extension axes', () => {
    const answers: Answers = {
      ...ANSWERS,
      target: 'vite-crx',
      browser: 'firefox',
      hostedFramework: 'solid',
      surfaces: ['devtools-panel'],
      layout: 'monorepo',
    };

    const actual = answersOf(emit(answers));
    const expected = {
      ...answers,
    };

    expect(actual)
      .toEqual(expected);
  });

  it.each([
    ['browser', 'safari'],
    ['hostedFramework', 'angular'],
    ['layout', 'polyrepo'],
  ])('rejects an unknown %s', (field, value) => {
    const config = v2({
      ...ANSWERS,
      [field]: value,
    });

    expect(() => {
      const configText = JSON.stringify(config);
      return answersOf(configText);
    }).toThrow(new RegExp(`${field} must be one of`));
  });

  it('round-trips the recorded manager and node versions', () => {
    const answers: Answers = {
      ...ANSWERS,
      packageManagerVersion: '10.2.0',
      nodeVersion: '26.1.0',
    };

    const actual = answersOf(emit(answers));
    const expected = {
      ...answers,
    };
    expect(actual).toEqual(expected);
  });

  it('round-trips the stores a project packages for', () => {
    const answers: Answers = {
      ...ANSWERS,
      target: 'vite-crx',
      browsers: ['chrome', 'firefox'],
    };

    const actual = answersOf(emit(answers));
    const expected = {
      ...answers,
    };
    expect(actual).toEqual(expected);
  });

  it.each([
    [['chrome', 'chrome'], 'must not contain duplicate values'],
    [['safari'], 'must be one of'],
  ])('rejects browsers of %j', (browsers, message) => {
    expect(() => {
      const configText = JSON.stringify(v2({
        ...ANSWERS,
        browsers,
      }));
      return answersOf(configText);
    }).toThrow(new RegExp(message));
  });

  it('rejects malformed JSON', () => {
    expect(() => {
      return answersOf('{');
    }).toThrow(/linteljs\.config\.json is not valid JSON/);
  });

  it('rejects a missing schema version', () => {
    expect(() => {
      return answersOf('{}');
    }).toThrow(/schemaVersion/);
  });

  it('rejects a schema version that is not a number', () => {
    expect(() => {
      const configText = JSON.stringify({
        $schema: CONFIG_SCHEMA_URL,
        schemaVersion: '1',
      });
      return answersOf(configText);
    }).toThrow(/schemaVersion must be 2/);
  });

  it('refuses a version-one config with the migrate command', () => {
    const configText = JSON.stringify({
      $schema: CONFIG_SCHEMA_URL,
      schemaVersion: 1,
    });

    expect(() => {
      return answersOf(configText);
    }).toThrow('linteljs.config.json schema version 1 is no longer read; run linteljs-core migrate');
  });

  const MISSING: [AnswerKey, ConfigOverrides][] = [
    ['e2e', {}],
    ['nodeVersion', { nodeVersion: undefined }],
  ];

  it.each(MISSING)('refuses a config missing %s when its shell requires it, naming the key', (key, without) => {
    const configText = config(without);
    const requiring: ShellOffers = {
      ...UNCHECKED,
      required: ['target', key],
    };

    expect(() => {
      return parseLinteljsConfig(configText, () => {
        return requiring;
      });
    }).toThrow(`linteljs.config.json is missing ${key} for vite-react`);
  });

  it('rejects a future schema version before the fields it carries', () => {
    expect(() => {
      const configText = JSON.stringify({
        $schema: CONFIG_SCHEMA_URL,
        schemaVersion: 3,
      });
      return answersOf(configText);
    }).toThrow(/schema version 3.*update @linteljs\/create/);
  });

  it('rejects a future schema version before inspecting new object-valued fields', () => {
    expect(() => {
      const configText = JSON.stringify({
        $schema: CONFIG_SCHEMA_URL,
        schemaVersion: 3,
        future: { nested: true },
      });
      return answersOf(configText);
    }).toThrow(/schema version 3.*update @linteljs\/create/);
  });

  it.each([
    [
      'a non-object value',
      '[]',
      /linteljs\.config\.json must be a JSON object/,
    ],
    [
      'an unexpected property',
      config({ unexpected: true }),
      /unexpected property: unexpected/,
    ],
    [
      'a project recorded as javascript',
      config({ typescript: false }),
      /unexpected property: typescript/,
    ],
    [
      'a different schema URL',
      config({ $schema: 'https://example.com/schema.json' }),
      /\$schema must be/,
    ],
    [
      'a missing target',
      config({ target: undefined }),
      TARGET_CHOICES,
    ],
    [
      'an unknown target',
      config({ target: 'ember' }),
      TARGET_CHOICES,
    ],
    [
      'a target named for an inherited property',
      config({ target: 'toString' }),
      TARGET_CHOICES,
    ],
    [
      'testing turned off',
      config({ testing: 'none' }),
      /testing must be one of: vitest, jest$/,
    ],
    [
      'an unknown testing choice',
      config({ testing: 'mocha' }),
      /testing must be one of: vitest, jest$/,
    ],
    [
      'a form library nested in a list',
      config({ libraries: [['react-hook-form']] }),
      /libraries must be one of/,
    ],
    [
      'an unknown package manager',
      config({ packageManager: 'deno' }),
      /packageManager must be one of: pnpm, npm, yarn, bun/,
    ],
    [
      'a non-array library list',
      config({ libraries: 'zod' }),
      /libraries must be an array/,
    ],
    [
      'an unknown library',
      config({ libraries: ['jquery'] }),
      /libraries must be one of: zod, es-toolkit, ts-pattern, t3-env/,
    ],
    [
      'a duplicate library',
      config({ libraries: ['zod', 'zod'] }),
      /libraries must not contain duplicate values/,
    ],
    [
      'a store outside the vocabulary',
      config({ store: 'false' }),
      /store must be one of: zustand, redux-toolkit/,
    ],
    [
      'a yes-or-no store at this version',
      config({ store: true }),
      /store must be one of: zustand, redux-toolkit/,
    ],
    [
      'an unknown type-safety choice',
      config({ typeSafety: 'unchecked' }),
      /typeSafety must be one of: strict, relaxed/,
    ],
    [
      'a non-array agent list',
      config({ agents: 'codex' }),
      /agents must be an array/,
    ],
    [
      'a missing agent list',
      config({ agents: undefined }),
      /agents must be an array/,
    ],
    [
      'an unknown agent',
      config({ agents: ['windsurf'] }),
      /agents must be one of: claude-code, codex, copilot, cursor/,
    ],
    [
      'a duplicate agent',
      config({ agents: ['codex', 'codex'] }),
      /agents must not contain duplicate values/,
    ],
    [
      'a non-array plugin list',
      config({ plugins: 'ponytail' }),
      /plugins must be an array/,
    ],
    [
      'a non-string plugin',
      config({ plugins: [1] }),
      /plugins must be one of: ponytail, context7, frontend-design/,
    ],
    [
      'an unknown plugin',
      config({ plugins: ['cursor'] }),
      /plugins must be one of: ponytail, context7, frontend-design/,
    ],
    [
      'a duplicate plugin',
      config({ plugins: ['ponytail', 'ponytail'] }),
      /plugins must not contain duplicate values/,
    ],
  ])('rejects %s', (_case, text, error) => {
    expect(() => {
      return answersOf(text);
    }).toThrow(error);
  });
});

describe('the router and the form libraries', () => {
  it('round-trips a router', () => {
    const answers = {
      ...ANSWERS,
      router: 'tanstack-router' as const,
    };

    const actual = answersOf(emit(answers));
    const expected = { router: 'tanstack-router' };
    expect(actual).toMatchObject(expected);
    const routerless = answersOf(emit(ANSWERS));
    expect(routerless).not.toHaveProperty('router');
  });

  it('rejects an unknown router', () => {
    expect(() => {
      const configText = config({ router: 'wouter' });
      return answersOf(configText);
    }).toThrow(/router must be one of: react-router, react-router-framework, tanstack-router/);
  });

  it('round-trips a form library, and keeps it out of libraries', () => {
    const answers = {
      ...ANSWERS,
      form: 'tanstack-form' as const,
    };
    const parsed = answersOf(emit(answers));

    const expected = { form: 'tanstack-form' };
    expect(parsed).toMatchObject(expected);
    expect(parsed.libraries).not.toContain('tanstack-form');
    const actual = answersOf(emit(ANSWERS));
    expect(actual).not.toHaveProperty('form');
  });

  it('round-trips a styling system, and keeps it out of libraries', () => {
    const parsed = answersOf(emit({
      ...ANSWERS,
      styling: 'tailwind',
    }));

    const expected = { styling: 'tailwind' };
    expect(parsed).toMatchObject(expected);
    expect(parsed.libraries).not.toContain('tailwind');
    const actual = answersOf(emit(ANSWERS));
    expect(actual).not.toHaveProperty('styling');
  });

  it('round-trips a data layer, and keeps it out of libraries', () => {
    const parsed = answersOf(emit({
      ...ANSWERS,
      data: 'tanstack-query',
    }));

    const expected = { data: 'tanstack-query' };
    expect(parsed).toMatchObject(expected);
    expect(parsed.libraries).not.toContain('tanstack-query');
    const actual = answersOf(emit(ANSWERS));
    expect(actual).not.toHaveProperty('data');
  });

  it('refuses rtk-query without the Redux store that ships it', () => {
    const parsed = answersOf(emit({
      ...ANSWERS,
      store: 'redux-toolkit',
      data: 'rtk-query',
    }));

    const expected = { data: 'rtk-query' };
    expect(parsed).toMatchObject(expected);

    expect(() => {
      const configText = emit({
        ...ANSWERS,
        store: 'zustand',
        data: 'rtk-query',
      });
      return answersOf(configText);
    }).toThrow(/rtk-query is not an answer for vite-react/);
  });

  it('refuses a value the shell does not offer', () => {
    expect(() => {
      const configText = config({
        target: 'angular-cli',
        styling: 'stylex',
      });
      return answersOf(configText);
    }).toThrow(/stylex is not an answer for angular-cli/);
  });

  it.each([
    [{
      target: 'vite-react',
      e2e: 'maestro',
    }, 'maestro is not an answer for vite-react'],
    [{
      target: 'expo',
      testing: 'jest',
      e2e: 'playwright',
    }, 'playwright is not an answer for expo'],
    [{
      target: 'expo',
      testing: 'vitest',
    }, 'vitest is not an answer for expo'],
    [{ testing: 'jest' }, 'jest is not an answer for vite-react'],
  ] as const)('refuses %o', (overrides, message) => {
    const configText = config(overrides);

    expect(() => {
      return answersOf(configText);
    }).toThrow(message);
  });

  it('reads testing jest on expo', () => {
    const configText = config({
      target: 'expo',
      testing: 'jest',
      e2e: 'maestro',
    });
    const parsed = answersOf(configText);
    expect(parsed.testing).toBe('jest');
    expect(parsed.e2e).toBe('maestro');
  });

  it('rejects an unknown form', () => {
    expect(() => {
      const configText = config({ form: 'formik' });
      return answersOf(configText);
    }).toThrow(/form must be one of: tanstack-form, react-hook-form/);
  });
});

describe('answers a shell never asks for', () => {
  it.each([
    [
      'a router on Vue, whose shell has no router',
      {
        target: 'vite-vue',
        router: 'react-router',
      },
      'router is not an answer for vite-vue',
    ],
    [
      'surfaces on React',
      {
        target: 'vite-react',
        surfaces: ['popup'],
      },
      'surfaces is not an answer for vite-react',
    ],
  ])('refuses %s', (_case, overrides, message) => {
    expect(() => {
      const configText = config(overrides);
      return answersOf(configText);
    }).toThrow(message);
  });

  it('accepts an answer the shell offers, and one it does not ask left at its unasked value', () => {
    const { router, surfaces } = answersOf(config({
      target: 'vite-react',
      router: 'tanstack-router',
    }));

    expect(router).toBe('tanstack-router');
    expect(surfaces).toBeUndefined();
  });
});

describe('a required answer the shell does not ask', () => {
  const UNASKED: ShellOffers = {
    ...UNCHECKED,
    offered: { testing: [] },
  };

  const testingOf = (testing: string): string => {
    const configText = config({ testing });
    const { projects } = parseLinteljsConfig(configText, () => {
      return UNASKED;
    });

    return projects[0].testing;
  };

  it('is accepted at its default and refused at anything else', () => {
    const testing = testingOf('vitest');

    expect(testing).toBe('vitest');

    expect(() => {
      return testingOf('jest');
    }).toThrow('testing is not an answer for vite-react');
  });
});

describe('the mocking answer', () => {
  it('round-trips through a config rather than being dropped', () => {
    const body = v2({
      ...ANSWERS,
      data: 'tanstack-query',
      mocking: 'msw',
    });
    const config = answersOf(JSON.stringify(body));

    expect(config.mocking).toBe('msw');
  });

  it('refuses msw without a data layer, as its requires names', () => {
    const body = v2({
      ...ANSWERS,
      mocking: 'msw',
    });

    const text = JSON.stringify(body);

    expect(() => {
      return answersOf(text);
    }).toThrow('msw is not an answer for vite-react');
  });

  it('refuses a listed value whose requires the answers leave unmet', () => {
    const body = v2({
      ...ANSWERS,
      plugins: ['context7'],
    });

    const text = JSON.stringify(body);

    expect(() => {
      return answersOf(text);
    }).toThrow('context7 is not an answer for vite-react');
  });
});

describe('the form answer', () => {
  it('accepts react-hook-form where the shell asks no hosted framework', () => {
    const configText = config({
      target: 'vite-react',
      form: 'react-hook-form',
    });
    const { form } = answersOf(configText);

    expect(form).toBe('react-hook-form');
  });

  it('accepts react-hook-form on astro with the react host and refuses it with the vue one', () => {
    const hostedBy = (hostedFramework: string): string => {
      return config({
        target: 'astro',
        hostedFramework,
        form: 'react-hook-form',
      });
    };

    const hosted = hostedBy('react');
    const refused = hostedBy('vue');
    const { form } = answersOf(hosted);

    expect(form).toBe('react-hook-form');

    expect(() => {
      return answersOf(refused);
    }).toThrow('react-hook-form is not an answer for astro');
  });

  it('accepts tanstack-form on astro with the svelte host and refuses it with none', () => {
    const hostedBy = (hostedFramework: string): string => {
      return config({
        target: 'astro',
        hostedFramework,
        form: 'tanstack-form',
      });
    };

    const hosted = hostedBy('svelte');
    const refused = hostedBy('none');
    const { form } = answersOf(hosted);

    expect(form).toBe('tanstack-form');

    expect(() => {
      return answersOf(refused);
    }).toThrow('tanstack-form is not an answer for astro');
  });
});

describe('the stories answer', () => {
  it('round-trips through a config rather than being dropped', () => {
    const configText = config({ stories: 'storybook' });
    const { stories } = answersOf(configText);

    expect(stories).toBe('storybook');
  });

  it('accepts storybook on astro with the vue host and refuses it with solid', () => {
    const hostedBy = (hostedFramework: string): string => {
      return config({
        target: 'astro',
        hostedFramework,
        stories: 'storybook',
      });
    };

    const hosted = hostedBy('vue');
    const refused = hostedBy('solid');
    const { stories } = answersOf(hosted);

    expect(stories).toBe('storybook');

    expect(() => {
      return answersOf(refused);
    }).toThrow('storybook is not an answer for astro');
  });
});

describe('the languages answer', () => {
  const configWith = (target: string): string => {
    const body = v2({
      ...ANSWERS,
      target,
      languages: ['ar', 'ja'],
    });

    return JSON.stringify(body);
  };

  it('round-trips through a config rather than being dropped', () => {
    const config = answersOf(configWith('vite-react'));

    const expected = ['ar', 'ja'];
    expect(config.languages).toEqual(expected);
  });
});

describe('a version-three config', () => {
  const monorepo = (projects: object, top: object = {}): string => {
    return JSON.stringify({
      $schema: CONFIG_SCHEMA_URL,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      ...pick(ANSWERS, WORKSPACE_KEYS),
      layout: 'monorepo',
      projects,
      ...top,
    });
  };

  const project = omit(ANSWERS, WORKSPACE_KEYS);

  it('refuses a v2 config written flat, without projects', () => {
    const configText = JSON.stringify({
      $schema: CONFIG_SCHEMA_URL,
      schemaVersion: 2,
      ...ANSWERS,
    });

    expect(() => {
      return parseLinteljsConfig(configText, offersOf);
    }).toThrow(/unexpected property: target/);
  });

  it('keeps each named project of a monorepo, in order', () => {
    const actual = parseLinteljsConfig(monorepo([
      {
        name: 'web',
        ...project,
      },
      {
        name: 'docs',
        ...project,
        target: 'astro',
      },
    ]), offersOf);
    const names = actual.projects
      .map(({ name }) => {
        return name;
      });
    const second = actual.projects[1];

    expect(names).toEqual(['web', 'docs']);
    expect(second?.target).toBe('astro');
    expect(actual.layout).toBe('monorepo');
  });

  it.each([
    [
      'projects that are not an array',
      {},
      /projects must be an array/,
    ],
    [
      'no projects',
      [],
      /at least one project/,
    ],
    [
      'a project that is not an object',
      ['web'],
      /each of projects must be an object/,
    ],
    [
      'a workspace answer inside a project',
      [{
        name: 'web',
        ...project,
        agents: [],
      }],
      /agents is a workspace answer/,
    ],
    [
      'a name that is not a string',
      [{ name: 1, ...project }],
      /a project name must be a string/,
    ],
    [
      'an unnamed project',
      [project],
      /needs a name matching/,
    ],
    [
      'an unnamed project beside a named one',
      [{ name: 'web', ...project }, project],
      /needs a name matching/,
    ],
    [
      'a name that is no directory',
      [{ name: 'Web App', ...project }],
      /needs a name matching/,
    ],
    [
      'a name that is not kebab-case',
      [{ name: 'my_app', ...project }],
      /needs a name matching/,
    ],
    [
      'two projects of one name',
      [{ name: 'web', ...project }, { name: 'web', ...project }],
      /project names must not/,
    ],
    [
      'a misfit answer in a later project',
      [{ name: 'web', ...project }, {
        name: 'x',
        ...project,
        target: 'mars',
      }],
      /target/,
    ],
  ])('refuses %s', (_label, projects, error) => {
    expect(() => {
      const configText = monorepo(projects);

      return parseLinteljsConfig(configText, offersOf);
    }).toThrow(error);
  });

  it('writes no name on a single project that has none', () => {
    const configText = monorepo([project], { layout: 'single' });
    const { projects } = parseLinteljsConfig(configText, offersOf);

    expect(projects[0]).not.toHaveProperty('name');
  });

  it('refuses a second project in a single layout', () => {
    const configText = monorepo([project, project], { layout: 'single' });

    expect(() => {
      return parseLinteljsConfig(configText, offersOf);
    }).toThrow(/a single layout holds one project/);
  });

  it('refuses an unexpected top-level property', () => {
    const configText = monorepo([{ name: 'web', ...project }], { target: 'vite-react' });

    expect(() => {
      return parseLinteljsConfig(configText, offersOf);
    }).toThrow(/unexpected property: target/);
  });
});
