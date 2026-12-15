import { posix } from 'node:path';

import { isString } from 'es-toolkit';

import { LANGUAGES } from '@config/constants';
import { type Host, type Language } from '@config/types';

import { type Answered } from '@choices/read/manifest/manifestReader';

import { type TreeWrite } from '../../../../verify/constants';
import { type Share, shareOf } from '../../../utils/shareUtils';
import { bunfigWriter } from '../../../write/bunfig/bunfigWriter';
import { eslintConfigWriter } from '../../../write/eslint-config/eslintConfigWriter';
import { gitignoreWriter } from '../../../write/gitignore/gitignoreWriter';
import { i18nConfigWriter } from '../../../write/i18n-config/i18nConfigWriter';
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

const languageOf = (value: string): Language => {
  const language = LANGUAGES
    .find((known) => {
      return known === value;
    });

  if (language === undefined) {
    throw new TypeError(`the answers name an unknown language ${value}`);
  }

  return language;
};

// English ships with any choice, first.
const languagesOf = (answers: Answered): Language[] => {
  const { languages } = answers;
  const chosen = languages === undefined ? [] : [languages].flat();
  const others = chosen
    .filter((language) => {
      return language !== 'en';
    })
    .map(languageOf);
  const ordered: Language[] = ['en', ...others];

  return ordered;
};

// Written wherever the share places the i18n folder, whose modules import it.
const i18nConfigsOf = (share: Share, answers: Answered): TreeWrite[] => {
  const { i18n } = shareOf(share, 'place');

  if (!isString(i18n)) {
    const none: TreeWrite[] = [];

    return none;
  }

  const text = i18nConfigWriter(languagesOf(answers));
  const path = posix.join(i18n, 'config.ts');
  const config = [writeOf(path, text, 'assemble/write/i18n-config')];

  return config;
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
    ...i18nConfigsOf(share, answers),
  ];

  return generated;
};
