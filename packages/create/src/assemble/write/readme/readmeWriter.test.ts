import {
  describe,
  expect,
  it,
} from 'vitest';

import { type PackageManager } from '@config/types';

import { ROOT_NOTE } from './constants';
import {
  type ReadmeFacts,
  type ReadmeProject,
  readmeWriter,
} from './readmeWriter';

const SCRIPTS = {
  'lint': 'eslint .',
  'lint:fix': 'eslint . --fix',
  'lint:css': 'stylelint src',
  'typecheck': 'tsc',
  'test': 'vitest run',
  'test:coverage': 'vitest run --coverage',
  'build': 'vite build',
  'check': 'pnpm lint && pnpm build',
};

const WEB: ReadmeProject = {
  name: 'web',
  packageName: 'web',
  dir: 'apps/web',
  label: 'Next.js',
  answers: {
    target: 'next',
    agents: ['claude-code'],
  },
  scripts: {
    ...SCRIPTS,
    dev: 'next dev',
    start: 'next start',
  },
};

const NATIVE: ReadmeProject = {
  name: 'mobile',
  packageName: 'mobile',
  dir: 'apps/mobile',
  label: 'React Native (Expo)',
  answers: { target: 'expo' },
  scripts: SCRIPTS,
};

const NATIVE_TESTED: ReadmeProject = {
  ...NATIVE,
  answers: {
    target: 'expo',
    e2e: 'maestro',
  },
};

const PACKAGE: ReadmeProject = {
  name: 'core',
  packageName: 'core',
  dir: 'packages/core',
  label: 'TypeScript package, no framework',
  answers: { target: 'typescript' },
  scripts: {
    'lint': 'eslint .',
    'lint:fix': 'eslint . --fix',
    'build': 'tsdown',
  },
};

const demoOf = (project: ReadmeProject, manager: PackageManager = 'pnpm'): string => {
  const { scripts } = project;
  const facts: ReadmeFacts = {
    name: 'demo',
    manager,
    scripts,
    projects: [project],
  };

  return readmeWriter(facts);
};

const withAgents = (agents: string[]): ReadmeProject => {
  const project: ReadmeProject = {
    ...WEB,
    answers: {
      target: 'next',
      agents,
    },
  };

  return project;
};

const shopOf = (manager: PackageManager, projects: ReadmeProject[]): string => {
  const scripts = { check: 'root check' };

  return readmeWriter({
    name: 'shop',
    manager,
    scripts,
    projects,
  });
};

describe('readmeWriter', () => {
  it('names the workspace and the lowest Node, then the gate and every command of the project', () => {
    const readme = demoOf(WEB);
    const opening = [
      '# demo',
      '',
      'A monorepo, created with [linteljs](https://www.npmjs.com/package/@linteljs/create). Needs Node 22.18.0 or newer.',
      '',
      '## Commands',
      '',
      '| what | command |',
      '| --- | --- |',
      '| full gate | `pnpm check` |',
      '| dev servers, all at once | `pnpm dev` |',
      '| lint with fixes | `pnpm lint:fix` |',
      '| test | `pnpm test` |',
      '| build | `pnpm build` |',
      '',
      '`check` runs `pnpm lint && pnpm build`. It passes on a new project, and coverage thresholds are 100%.',
      '`package.json` lists every other script.',
      '',
      "At the root, `lint` and `typecheck` cover the root's own files, and `check` runs them,",
      "then every project's `check`. `lint:fix` covers the root's own files, then every project's. "
      + 'The other commands above',
      'run in each project that has the script.',
      '',
      '### web',
      '',
      'Next.js, in `apps/web/`.',
      '',
      '| what | command |',
      '| --- | --- |',
      '| dev server | `pnpm --filter web dev` |',
      '| lint | `pnpm --filter web lint:fix`, then `pnpm --filter web lint` |',
      '| lint styles | `pnpm --filter web lint:css` |',
      '| typecheck | `pnpm --filter web typecheck` |',
      '| test | `pnpm --filter web test` |',
      '| coverage | `pnpm --filter web test:coverage` |',
      '| build | `pnpm --filter web build` |',
      '',
      '## Where the standard lives',
      '',
    ].join('\n');

    const start = readme.slice(0, opening.length);

    expect(start).toBe(opening);
    expect(readme).toContain('## Where the standard lives\n\n- `eslint.config.ts` calls `linteljs`');
    expect(readme).toContain('## Git hooks\n\n`pnpm install` installs the git hooks.');
    expect(readme).toMatch(/[^\n]\n$/u);
    expect(readme).not.toContain('{');
    expect(readme).not.toContain('## Native builds');
  });

  it('opens a package at the root as a sentence', () => {
    const readme = demoOf({
      ...PACKAGE,
      dir: '.',
    });

    expect(readme).toContain('# demo\n\nA single `typescript` package, created with [linteljs]');
  });

  it('gives a project at the root one table of its own commands, and no directory', () => {
    const readme = demoOf({
      ...WEB,
      dir: '.',
      answers: {
        target: 'next',
        e2e: 'playwright',
      },
    });
    const opening = [
      '# demo',
      '',
      'A single `next` package, created with [linteljs](https://www.npmjs.com/package/@linteljs/create). Needs Node 22.18.0 or newer.',
      '',
      '## Commands',
      '',
      '| what | command |',
      '| --- | --- |',
      '| full gate | `pnpm check` |',
      '| dev server | `pnpm dev` |',
      '| lint | `pnpm lint:fix`, then `pnpm lint` |',
      '| lint styles | `pnpm lint:css` |',
      '| typecheck | `pnpm typecheck` |',
      '| test | `pnpm test` |',
      '| coverage | `pnpm test:coverage` |',
      '| build | `pnpm build` |',
      '',
      '`check` runs `pnpm lint && pnpm build`. It passes on a new project, and coverage thresholds are 100%.',
      '`package.json` lists every other script.',
      '',
      '## End-to-end tests',
      '',
      '`pnpm exec playwright install chromium` downloads',
    ].join('\n');

    const start = readme.slice(0, opening.length);

    expect(start).toBe(opening);
    expect(readme).not.toContain(ROOT_NOTE);
  });

  it.each([
    [
      'the start of a target with no dev script',
      {
        ...NATIVE,
        scripts: {
          ...SCRIPTS,
          start: 'expo start',
        },
      },
      '| --- | --- |\n| dev server | `pnpm --filter mobile start` |\n| lint |',
    ],
    [
      'no dev server for a library',
      PACKAGE,
      '| --- | --- |\n| lint |',
    ],
  ])('names %s', (_, project, rows) => {
    const readme = demoOf(project);

    expect(readme).toContain(rows);
  });

  it('tells how to run the Playwright specs, and only with them', () => {
    const plain = demoOf(WEB);
    const readme = demoOf({
      ...WEB,
      answers: {
        target: 'next',
        e2e: 'playwright',
      },
    }, 'npm');

    expect(plain).not.toContain('## End-to-end tests');

    expect(readme).toContain('## End-to-end tests\n\nIn `apps/web/`, `npx playwright install chromium` downloads');
    expect(readme).toContain('once, then\n`npm run e2e` builds');
  });

  it('tells how to run the Maestro flows, and only with them', () => {
    const plain = demoOf(NATIVE);
    const readme = demoOf(NATIVE_TESTED, 'npm');

    expect(plain).not.toContain('## End-to-end tests');

    expect(readme).toContain('## End-to-end tests on a device\n\nInstall the [Maestro CLI]');
    expect(readme).toContain('In `apps/mobile/`, `npx expo run:ios --configuration Release` or\n');
    expect(readme).toContain('`npx expo run:android --variant release` puts');
    expect(readme).toContain('`npm run e2e` runs the flows');
    expect(readme).not.toContain('## End-to-end tests\n');
  });

  it('leaves out what the scripts lack', () => {
    const readme = demoOf(PACKAGE);
    const rows = [
      '| lint | `pnpm --filter core lint:fix`, then `pnpm --filter core lint` |',
      '| build | `pnpm --filter core build` |\n\n## Where the standard lives',
    ].join('\n');
    const rootRows = [
      '| full gate | `pnpm check` |',
      '| lint with fixes | `pnpm lint:fix` |',
      '| build | `pnpm build` |',
      '',
      ROOT_NOTE,
    ].join('\n');

    expect(readme).toContain(rows);

    expect(readme).toContain(rootRows);

    expect(readme).toContain('`eslint --fix` and a typecheck');
  });

  it('promises coverage only where the project measures it', () => {
    const readme = demoOf({
      ...PACKAGE,
      scripts: { check: 'x' },
    });

    expect(readme).toContain('`check` runs `x`. It passes on a new project.\n`package.json`');
  });

  it.each<[PackageManager, string, string]>([
    [
      'pnpm',
      '`pnpm ios` and `pnpm android`',
      '`pnpm exec expo run:ios` or `pnpm exec expo run:android`',
    ],
    [
      'npm',
      '`npm run ios` and `npm run android`',
      '`npx expo run:ios` or `npx expo run:android`',
    ],
    [
      'yarn',
      '`yarn ios` and `yarn android`',
      '`yarn expo run:ios` or `yarn expo run:android`',
    ],
    [
      'bun',
      '`bun run ios` and `bun run android`',
      '`bunx expo run:ios` or `bunx expo run:android`',
    ],
  ])('tells an Expo project how %s builds it', (manager, start, build) => {
    const readme = demoOf(NATIVE, manager);

    expect(readme).toContain(`## Native builds\n\nIn \`apps/mobile/\`, ${start} open the app in Expo Go.\n`);
    expect(readme).toContain(build);
    expect(readme).toContain('`APP_ID` in `app.config.ts`: change it before publishing.');
    expect(readme).toContain(`\`${manager} install\` installs the git hooks.`);
  });
});

describe('readmeWriter on several projects', () => {
  it.each<[PackageManager, string]>([
    ['pnpm', 'pnpm --filter mobile build'],
    ['npm', 'npm run build -w mobile'],
    ['yarn', 'yarn workspace mobile build'],
    ['bun', 'bun run --filter mobile build'],
  ])('runs a project from the root with %s', (manager, command) => {
    const readme = shopOf(manager, [NATIVE, PACKAGE]);

    expect(readme).toContain(`| build | \`${command}\` |`);
  });

  it('gives each kind of end-to-end test its own heading', () => {
    const web = {
      ...WEB,
      answers: {
        target: 'next',
        e2e: 'playwright',
      },
    };
    const readme = shopOf('pnpm', [web, NATIVE_TESTED]);

    expect(readme).toContain('## End-to-end tests\n\nIn `apps/web/`, `pnpm exec playwright');
    expect(readme).toContain('## End-to-end tests on a device\n\nInstall');
    expect(readme).toContain('In `apps/mobile/`, `pnpm exec expo run:ios');
  });

  it('gives the gate first, then each project its own section', () => {
    const second = {
      ...NATIVE,
      name: 'tablet',
      packageName: 'tablet',
      dir: 'apps/tablet',
    };
    const readme = shopOf('pnpm', [
      NATIVE,
      second,
      PACKAGE,
    ]);

    expect(readme).toContain('# shop\n\nA monorepo, created with');
    expect(readme).toContain('## Commands\n\n| what | command |\n| --- | --- |\n| full gate | `pnpm check` |\n\n');
    expect(readme).toContain('`check` runs `root check`.');
    expect(readme).toContain('It passes on a new project.\n');
    expect(readme).toContain(`${ROOT_NOTE}\n\n### mobile\n\nReact Native (Expo), in \`apps/mobile/\`.`);
    expect(readme).toContain('### core\n\nTypeScript package, no framework, in `packages/core/`.');
    expect(readme).toContain('## Native builds\n\nIn `apps/mobile/` or `apps/tablet/`, `pnpm ios` and');
    expect(readme).toContain('`eslint --fix`, `stylelint --fix` and a typecheck');
  });
});

describe('readmeWriter on the agents', () => {
  it('writes a section for each picked agent, once, after what the hooks do', () => {
    const readme = demoOf(withAgents([
      'cursor',
      'claude-code',
      'claude-code',
    ]));
    const headings = readme
      .split('\n')
      .filter((line) => {
        return line.startsWith('### ');
      });

    expect(headings).toEqual([
      '### web',
      '### Claude Code',
      '### Cursor',
    ]);

    expect(readme).toContain('## Agents\n\nThe hooks in `plugins/linteljs/hooks/` deny');
    expect(readme).toContain('A commit is held until `pnpm check`');
    expect(readme).toContain('`plugins/linteljs/skills/linteljs/references/`');
    expect(readme).toContain('`pnpm dlx @linteljs/create sync` rewrites `plugins/linteljs/`');
  });

  it.each([
    [
      'claude-code',
      'Claude Code',
      '.claude/settings.json',
    ],
    [
      'codex',
      'Codex',
      '.agents/plugins/marketplace.json',
    ],
    [
      'copilot',
      'Copilot',
      '.github/instructions/',
    ],
    [
      'cursor',
      'Cursor',
      '.cursor/rules/',
    ],
    [
      'gemini-cli',
      'Gemini CLI',
      '.gemini/settings.json',
    ],
    [
      'antigravity',
      'Antigravity',
      '.agents/rules/',
    ],
  ])('names the files %s reads', (agent, title, file) => {
    const readme = demoOf(withAgents([agent]));
    const section = readme
      .split(`### ${title}\n\n`)
      .at(1);

    expect(section).toContain(`\`${file}\``);
  });

  it('tells what the hooks do where one of the agents runs them', () => {
    const readme = demoOf(withAgents(['cursor', 'antigravity']));

    expect(readme).toContain('## Agents\n\nThe hooks in `plugins/linteljs/hooks/` deny');
  });

  it('claims no hooks for Antigravity alone', () => {
    const readme = demoOf(withAgents(['antigravity']));

    expect(readme).toContain('## Agents\n\n### Antigravity');
  });

  it('names no agent file where none is picked', () => {
    const readme = demoOf(withAgents([]));

    expect(readme).toContain('reaches this project on update.\n- `pnpm dlx @linteljs/create sync` asks before');
    expect(readme).toMatch(/commitlint checks the message\.\n$/u);
    expect(readme).not.toContain('plugins/linteljs');
  });
});
