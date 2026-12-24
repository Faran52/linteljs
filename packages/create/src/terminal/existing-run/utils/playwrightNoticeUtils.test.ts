import { join } from 'node:path';

import { expect, it } from 'vitest';

import { textOf } from '@utils/contentUtils';

import { readIfPresent, TEMPLATES_ROOT } from '@disk';
import { type Change, type World } from '@reconcile/types';

import { playwrightNoticesOf } from './playwrightNoticeUtils';

const CONFIG = 'playwright.config.ts';

const path = join(TEMPLATES_ROOT, 'shared/e2e/playwright/root', CONFIG);

const text = await readIfPresent(path);

const template = textOf(text);

const SPECS = ['src/main.ts', 'e2e/cart/cart.e2e.ts'];

const createdAt = (file: string): Change => {
  const change: Change = {
    kind: 'create',
    path: file,
    content: template,
    needsApproval: false,
  };

  return change;
};

const worldWith = (scripts: Record<string, string>): World => {
  return new Map([['package.json', JSON.stringify({ scripts })]]);
};

const FITTING = worldWith({
  build: 'vite build',
  preview: 'vite preview',
});

it('asks for a spec where the project has none that the config would run', () => {
  const none = playwrightNoticesOf(FITTING, [createdAt(CONFIG)], [
    'e2e/helpers.ts',
    'src/e2e/a.e2e.ts',
    'e2e/a.e2e.tsx',
  ]);
  const some = playwrightNoticesOf(FITTING, [createdAt(CONFIG)], SPECS);

  expect(none).toStrictEqual([
    'playwright.config.ts runs the specs in e2e/ whose name ends in .e2e.ts, and there is none: add one, such as '
    + 'e2e/home.e2e.ts. The e2e script fails until then.',
  ]);

  expect(some).toStrictEqual([]);
});

it('names the line to change where a script the config runs is missing', () => {
  const world = worldWith({ build: 'webpack' });
  const notices = playwrightNoticesOf(world, [createdAt(CONFIG)], SPECS);

  expect(notices).toStrictEqual([
    'playwright.config.ts serves the app with a preview script, and package.json has none: change the command line '
    + 'under webServer to what builds and serves yours.',
  ]);
});

it.each([
  ['vite preview --port 5000', '5000'],
  ['vite preview --port=5000', '5000'],
  ['PORT=8080 node server.js', '8080'],
  ['serve -p 3000 dist', '3000'],
])('names the line to change where the project serves by %s', (preview, port) => {
  const world = worldWith({
    build: 'vite build',
    preview,
  });
  const notices = playwrightNoticesOf(world, [createdAt(CONFIG)], SPECS);

  expect(notices).toStrictEqual([
    `your preview script serves port ${port}, and playwright.config.ts opens another: change its BASE_URL line.`,
  ]);
});

it('says nothing of a script on the port the config opens', () => {
  const world = worldWith({
    build: 'vite build',
    preview: 'vite preview --port 4173',
  });
  const notices = playwrightNoticesOf(world, [createdAt(CONFIG)], SPECS);

  expect(notices).toStrictEqual([]);
});

it('says nothing of a config the project has already, or of another file', () => {
  const kept: Change = {
    kind: 'conflict',
    path: CONFIG,
    content: template,
    needsApproval: true,
  };
  const notices = playwrightNoticesOf(FITTING, [kept, createdAt('vitest.config.ts')], []);

  expect(notices).toStrictEqual([]);
});
