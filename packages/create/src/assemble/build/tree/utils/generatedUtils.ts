import { isString } from 'es-toolkit';

import { type Host } from '@config/types';

import { type Answered } from '@choices/read/manifest/manifestReader';

import { type TreeWrite } from '../../../../verify/constants';
import { type Share, shareOf } from '../../../utils/shareUtils';
import { bunfigWriter } from '../../../write/bunfig/bunfigWriter';
import { eslintConfigWriter } from '../../../write/eslint-config/eslintConfigWriter';
import { gitignoreWriter } from '../../../write/gitignore/gitignoreWriter';
import { manifestWriter } from '../../../write/manifest/manifestWriter';
import { packageJsonWriter } from '../../../write/package-json/packageJsonWriter';
import { pnpmWorkspaceWriter } from '../../../write/pnpm-workspace/pnpmWorkspaceWriter';
import { providersPathOf, providersWriter } from '../../../write/providers/providersWriter';
import { setupTestsWriter } from '../../../write/setup-tests/setupTestsWriter';
import { tsconfigWriter } from '../../../write/tsconfig/tsconfigWriter';
import { yarnrcWriter } from '../../../write/yarnrc/yarnrcWriter';
import { VERSIONS } from '../constants';

interface KeyedWriter {
  keys: string[];
  path: string
    | ((share: Share) => string);
  source: string;
  writer: (share: Share) => string;
}

export const writeOf = (path: string, content: string, source: string): TreeWrite => {
  const write: TreeWrite = {
    path,
    content,
    source,
  };

  return write;
};

const eslintConfigOf = (share: Share): string => {
  const options = shareOf(share, 'eslint');

  return eslintConfigWriter(options);
};

// Each generated file past package.json and the manager's files is written only when a folder shares one of its keys.
const KEYED_WRITERS: KeyedWriter[] = [
  {
    keys: ['eslint'],
    path: 'eslint.config.ts',
    source: 'assemble/write/eslint-config',
    writer: eslintConfigOf,
  },
  {
    keys: ['gitignore'],
    path: '.gitignore',
    source: 'assemble/write/gitignore',
    writer: gitignoreWriter,
  },
  {
    keys: ['providers'],
    path: providersPathOf,
    source: 'assemble/write/providers',
    writer: providersWriter,
  },
  {
    keys: ['setupFiles'],
    path: '__mocks__/setupTests.ts',
    source: 'assemble/write/setup-tests',
    writer: setupTestsWriter,
  },
  {
    keys: ['tsconfig'],
    path: 'tsconfig.json',
    source: 'assemble/write/tsconfig',
    writer: tsconfigWriter,
  },
];

// The recorded browsers are the full list, the answered browser first.
const browsersOf = (answers: Answered): string[] => {
  const { browsers } = answers;

  if (browsers === undefined) {
    throw new TypeError('the answers name no browsers');
  }

  const listed = [browsers].flat();

  return listed;
};

const manifestsOf = (share: Share, answers: Answered): TreeWrite[] => {
  if (!Object.hasOwn(share, 'manifest')) {
    const none: TreeWrite[] = [];

    return none;
  }

  const browsers = browsersOf(answers);

  return manifestWriter(share, browsers)
    .map(({ path, content }) => {
      return writeOf(path, content, 'assemble/write/manifest');
    });
};

export const packageJsonOf = (share: Share, host: Host, catalogued: boolean): TreeWrite => {
  const text = packageJsonWriter(share, VERSIONS, host.packageManager, catalogued);

  return writeOf('package.json', text, 'assemble/write/package-json');
};

export const keyedOf = (share: Share): TreeWrite[] => {
  return KEYED_WRITERS
    .filter(({ keys }) => {
      return keys
        .some((key) => {
          return Object.hasOwn(share, key);
        });
    })
    .map(({
      path,
      source,
      writer,
    }) => {
      const content = writer(share);
      const target = isString(path) ? path : path(share);

      return writeOf(target, content, source);
    });
};

// The first share is the project's; npm reads no file of its own.
export const managerFilesOf = (
  shares: readonly [Share, ...Share[]],
  host: Host,
  packages: readonly string[],
  catalog: Readonly<Record<string, string>>,
): TreeWrite[] => {
  const [share] = shares;

  if (host.packageManager === 'pnpm') {
    const text = pnpmWorkspaceWriter(share, VERSIONS, packages, catalog);

    const pnpmWorkspace = [writeOf('pnpm-workspace.yaml', text, 'assemble/write/pnpm-workspace')];

    return pnpmWorkspace;
  }

  if (host.packageManager === 'yarn') {
    const text = yarnrcWriter(shares, host.packageManagerVersion);

    const yarnrc = [writeOf('.yarnrc.yml', text, 'assemble/write/yarnrc')];

    return yarnrc;
  }

  if (host.packageManager === 'bun') {
    const text = bunfigWriter(share, VERSIONS);

    const bunfig = [writeOf('bunfig.toml', text, 'assemble/write/bunfig')];

    return bunfig;
  }

  return [];
};

export const generatedOf = (share: Share, answers: Answered, packageFiles: readonly TreeWrite[]): TreeWrite[] => {
  const generated = [
    ...packageFiles,
    ...keyedOf(share),
    ...manifestsOf(share, answers),
  ];

  return generated;
};
