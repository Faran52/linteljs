import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  commandsOf,
  entriesWhere,
  runnableOf,
  scriptsOver,
  withoutHuskyInstall,
} from './scriptUtils';

it('keeps the entries the predicate takes', () => {
  const kept = entriesWhere({
    react: '^19.0.0',
    qs: '^6.0.0',
    vite: false,
  }, (name, value) => {
    return name !== 'qs' && value !== false;
  });

  expect(kept).toStrictEqual({ react: '^19.0.0' });
});

it('reads the commands, past a value that is no string', () => {
  const commands = commandsOf({
    dev: 'vite',
    build: 1,
  });

  expect(commands).toStrictEqual(['vite']);
});

describe('runnableOf', () => {
  it('drops a command that reads a missing file, and the runs of a script that leaves empty', () => {
    const scripts = runnableOf({
      check: 'node --run typecheck',
      messages: 'paraglide-js compile --project ./project.inlang --outdir ./.svelte-kit/paraglide',
      typecheck: 'node --run messages && svelte-check --tsconfig ./tsconfig.json',
      prepare: 'node --run messages',
    }, ['project.inlang/settings.json']);

    expect(scripts).toStrictEqual({
      check: 'node --run typecheck',
      typecheck: 'svelte-check --tsconfig ./tsconfig.json',
    });
  });

  it('takes no file for a folder whose name it starts with', () => {
    const scripts = { build: 'tool ./project' };
    const runnable = runnableOf(scripts, ['project.inlang/settings.json']);

    expect(runnable).toStrictEqual(scripts);
  });

  it('leaves a value that is no string', () => {
    const runnable = runnableOf({ build: 1 }, []);

    expect(runnable).toStrictEqual({ build: 1 });
  });
});

it('takes a husky install out of the install scripts, with its guard, and a script it leaves empty', () => {
  const stripped = withoutHuskyInstall({
    hooks: 'husky install',
    postinstall: 'is-ci || husky install',
    prepare: 'husky install .config/husky && node build.js',
  });

  expect(stripped).toStrictEqual({
    hooks: 'husky install',
    prepare: 'node build.js',
  });
});

it.each([
  'node build.js; husky install',
  'husky install; node build.js',
])('leaves a husky install joined to another command: %s', (prepare) => {
  const stripped = withoutHuskyInstall({ prepare });

  expect(stripped).toStrictEqual({ prepare });
});

it('leaves the install scripts that run no husky install, an empty one and a value that is no string', () => {
  const own = {
    postinstall: '',
    prepare: 1,
  };
  const stripped = withoutHuskyInstall(own);

  expect(stripped).toStrictEqual(own);
});

describe('scriptsOver', () => {
  it('keeps the project\'s own scripts, but for the gate\'s', () => {
    const scripts = scriptsOver({
      'dev': 'next dev -p 4000',
      'lint': 'eslint',
      'lint:css': 'stylelint src',
      'prelint': 'node before.js',
      'test': 'vitest',
      'test:coverage-report': 'node report.js',
      'typecheck': 'tsc',
    }, {
      'dev': 'next dev',
      'lint': 'eslint . --concurrency auto',
      'lint:css': 'stylelint "src/**/*.css"',
      'prelint': 'node ours.js',
      'test': 'vitest run',
      'test:coverage-report': 'vitest run --coverage',
      'typecheck': 'tsc --noEmit',
      'start': 'next start',
    });

    expect(scripts).toStrictEqual({
      'dev': 'next dev -p 4000',
      'lint': 'eslint . --concurrency auto',
      'lint:css': 'stylelint "src/**/*.css"',
      'prelint': 'node before.js',
      'test': 'vitest',
      'test:coverage-report': 'node report.js',
      'typecheck': 'tsc --noEmit',
      'start': 'next start',
    });
  });

  it('runs the project\'s own install command after ours, once', () => {
    const ours = { prepare: 'husky && svelte-kit sync' };
    const joined = scriptsOver({ prepare: 'svelte-kit sync && node build.js' }, ours);
    const again = scriptsOver(joined, ours);

    expect(joined).toStrictEqual({ prepare: 'husky && svelte-kit sync && node build.js' });
    expect(again).toStrictEqual(joined);
  });

  it('leaves out a script that repeats the command the project has its own for', () => {
    const scripts = scriptsOver({ build: 'tsc -p .' }, {
      build: 'tsdown',
      prepack: 'tsdown',
    });

    expect(scripts).toStrictEqual({ build: 'tsc -p .' });
  });

  it('takes ours where either is no string', () => {
    const scripts = scriptsOver({ build: 1 }, { build: 'tsdown' });

    expect(scripts).toStrictEqual({ build: 'tsdown' });
  });
});
