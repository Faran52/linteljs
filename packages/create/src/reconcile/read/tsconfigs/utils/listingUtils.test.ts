import {
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  it,
} from 'vitest';

import { listedIn } from './listingUtils';

const TSC = 'node_modules/typescript/bin/tsc';

const VUE_TSC = 'node_modules/vue-tsc/bin/vue-tsc.js';

// Answers with the list only when asked for it, on the root config.
const LISTING = `const [, , flag, config, option] = process.argv;
if (flag === '-p' && option === '--listFilesOnly') {
  console.log(config.replace('tsconfig.json', 'src/index.ts'));
  console.log('/elsewhere/types.d.ts');
}
`;

let root = '';

const compilerAt = async (path: string, script: string): Promise<void> => {
  const file = join(root, path);

  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, script);
};

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-listing-');

  root = await mkdtemp(prefix);
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

it('lists what the installed TypeScript reads in the project', async () => {
  await compilerAt(TSC, LISTING);

  const files = await listedIn(root);

  expect(files).toStrictEqual(['src/index.ts']);
});

it('lists a project whose path has backslashes, which TypeScript prints as slashes', async () => {
  const project = join(root, 'code\\app');
  const compiler = join(project, TSC);

  await mkdir(dirname(compiler), { recursive: true });
  await writeFile(compiler, LISTING.replace('config.replace(', "config.replaceAll('\\\\', '/').replace("));

  const files = await listedIn(project);

  expect(files).toStrictEqual(['src/index.ts']);
});

it('lists a file named as the last line of a crash is', async () => {
  await compilerAt(TSC, LISTING.replace('src/index.ts', 'src/Node.js v26.ts'));

  const files = await listedIn(root);

  expect(files).toStrictEqual(['src/Node.js v26.ts']);
});

it('asks vue-tsc first, which follows a component', async () => {
  await compilerAt(TSC, '');
  await compilerAt(VUE_TSC, LISTING);

  const files = await listedIn(root);

  expect(files).toStrictEqual(['src/index.ts']);
});

it('knows nothing before the packages are installed', async () => {
  const files = await listedIn(root);

  expect(files).toBeNull();
});

it.each([
  ['a base it could not read', "console.log(\"error TS5083: Cannot read file '/a/base.json'.\")"],
  ['a package it extends that is not there', "console.log(\"tsconfig.json(1,12): error TS6053: File 'a' not found.\")"],
  ['an option it does not know', "console.log(\"error TS5023: Unknown compiler option '--listFilesOnly'.\")"],
  ['its own crash', "throw new Error('broken')"],
])('takes no list cut short by %s', async (_, failure) => {
  await compilerAt(TSC, `${LISTING}${failure};\n`);

  const files = await listedIn(root);

  expect(files).toBeNull();
});
