import {
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  it,
} from 'vitest';

import { type World } from '@reconcile/types';

import { importedLintPackages } from './importedUtils';

const FILES = {
  'eslint.config.js': "import parser from '@typescript-eslint/parser';\n",
  'config/.eslintrc.cjs': "module.exports = { parser: require.resolve('@typescript-eslint/parser') };\n",
  'config/.eslintrc.rules/no-bar.ts': "import '@typescript-eslint/type-utils';\n",
  'docs/rules.md': "import '@typescript-eslint/types';\n",
  'rules/no-foo.ts': "import { ESLintUtils } from '@typescript-eslint/utils';\nimport { x } from './x';\n",
  'rules/late.ts': "const late = import(\n  '@typescript-eslint/typescript-estree'\n);\n",
  'rules/tester.cjs': "const { RuleTester } = require('@typescript-eslint/rule-tester/dist/index.js');\n",
  'rules/unlisted.ts': "import '@typescript-eslint/scope-manager';\nimport 'zod';\n",
};

let root = '';

const importedOf = async (devDependencies: Record<string, string>): Promise<string[]> => {
  const manifest = JSON.stringify({ devDependencies });
  const world: World = new Map([['package.json', manifest]]);
  const tracked = [...Object.keys(FILES), 'rules/deleted.ts'];

  return await importedLintPackages(root, world, tracked);
};

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-imported-');

  root = await mkdtemp(prefix);
  await mkdir(join(root, 'config/.eslintrc.rules'), { recursive: true });
  await mkdir(join(root, 'docs'));
  await mkdir(join(root, 'rules'));

  for (const [path, text] of Object.entries(FILES)) {
    await writeFile(join(root, path), text);
  }
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

it('finds the listed lint libraries the code imports, and not what a lint config does', async () => {
  const imported = await importedOf({
    '@typescript-eslint/parser': '^8.0.0',
    '@typescript-eslint/rule-tester': '^8.0.0',
    '@typescript-eslint/type-utils': '^8.0.0',
    '@typescript-eslint/types': '^8.0.0',
    '@typescript-eslint/typescript-estree': '^8.0.0',
    '@typescript-eslint/utils': '^8.0.0',
    'zod': '^4.0.0',
  });

  expect(imported).toStrictEqual([
    '@typescript-eslint/type-utils',
    '@typescript-eslint/utils',
    '@typescript-eslint/typescript-estree',
    '@typescript-eslint/rule-tester',
  ]);
});

it('reads no code where package.json lists none', async () => {
  // A read of a folder throws.
  await mkdir(join(root, 'rules/deleted.ts'));

  const imported = await importedOf({ zod: '^4.0.0' });

  expect(imported).toStrictEqual([]);
});
