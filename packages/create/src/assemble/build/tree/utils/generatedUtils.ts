import { posix } from 'node:path';

import { isString } from 'es-toolkit';

import { LANGUAGES } from '@config/constants';
import { type Host, type Language } from '@config/types';

import { parsedAs } from '@utils/objectUtils';

import { type Answered, type Question } from '@choices/read/manifest/manifestReader';

import { type TreeWrite } from '../../../../verify/constants';
import { installShareOf } from '../../../utils/installUtils';
import {
  isShare,
  pinnedVersionsOf,
  type Share,
  shareOf,
  stringRecordOf,
  stringsOf,
} from '../../../utils/shareUtils';
import { bunfigWriter } from '../../../write/bunfig/bunfigWriter';
import { eslintConfigWriter } from '../../../write/eslint-config/eslintConfigWriter';
import { gitignoreWriter } from '../../../write/gitignore/gitignoreWriter';
import { i18nConfigWriter } from '../../../write/i18n-config/i18nConfigWriter';
import { INLANG_PLUGIN, INLANG_SETTINGS } from '../../../write/inlang-settings/constants';
import { inlangSettingsWriter } from '../../../write/inlang-settings/inlangSettingsWriter';
import { RECORD_FILE } from '../../../write/linteljs-record/constants';
import { type LinteljsRecord, linteljsRecordWriter } from '../../../write/linteljs-record/linteljsRecordWriter';
import { manifestWriter } from '../../../write/manifest/manifestWriter';
import { nuxtConfigWriter } from '../../../write/nuxt-config/nuxtConfigWriter';
import { packageJsonWriter } from '../../../write/package-json/packageJsonWriter';
import { pnpmWorkspaceWriter } from '../../../write/pnpm-workspace/pnpmWorkspaceWriter';
import { providersPathOf, providersWriter } from '../../../write/providers/providersWriter';
import { setupTestsWriter } from '../../../write/setup-tests/setupTestsWriter';
import { tsconfigWriter } from '../../../write/tsconfig/tsconfigWriter';
import { yarnrcWriter } from '../../../write/yarnrc/yarnrcWriter';
import { VERSIONS } from '../constants';

// What the generated files state beyond the share: the project's name and folder, the machine that made it and the
// questions asked.
export interface RecordProject {
  name: string;
  dir: string;
  host: Host;
  questions: readonly Question[];
}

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

// Inlang's settings go beside the config for a share that lists its plugin.
const inlangSettingsOf = (
  share: Share,
  languages: readonly Language[],
  i18n: string,
  dir: string,
): TreeWrite[] => {
  if (!stringsOf(share, 'devDependencies').includes(INLANG_PLUGIN)) {
    const none: TreeWrite[] = [];

    return none;
  }

  const text = inlangSettingsWriter(languages, i18n, dir);
  const settings = [writeOf(INLANG_SETTINGS, text, 'assemble/write/inlang-settings')];

  return settings;
};

// Written wherever the share places the i18n folder, whose modules import it.
const i18nConfigsOf = (share: Share, answers: Answered, dir: string): TreeWrite[] => {
  const { i18n } = shareOf(share, 'place');

  if (!isString(i18n)) {
    const none: TreeWrite[] = [];

    return none;
  }

  const languages = languagesOf(answers);
  const text = i18nConfigWriter(languages);
  const path = posix.join(i18n, 'config.ts');
  const configs = [
    writeOf(path, text, 'assemble/write/i18n-config'),
    ...inlangSettingsOf(share, languages, i18n, dir),
  ];

  return configs;
};

// `eslint.framework` tells Nuxt from the other Vue shells.
const nuxtConfigsOf = (share: Share): TreeWrite[] => {
  const { framework } = shareOf(share, 'eslint');

  if (framework !== 'nuxt') {
    const none: TreeWrite[] = [];

    return none;
  }

  const text = nuxtConfigWriter(share);
  const config = [writeOf('nuxt.config.ts', text, 'assemble/write/nuxt-config')];

  return config;
};

// The final package.json's scripts, which the record's gate rows read.
const scriptsOf = (packageFiles: readonly TreeWrite[]): Record<string, string> => {
  const packageJson = packageFiles
    .find(({ path }) => {
      return path === 'package.json';
    });

  if (packageJson === undefined) {
    return {};
  }

  const parsed = parsedAs(packageJson.content, isShare);

  if (parsed === null) {
    throw new TypeError('package.json is not an object');
  }

  return stringRecordOf(parsed, 'scripts');
};

// Written into the share's config folder; a library places none, having no starter page to read it.
const linteljsRecordsOf = (
  share: Share,
  answers: Answered,
  packageFiles: readonly TreeWrite[],
  project: RecordProject,
): TreeWrite[] => {
  const { config, i18n } = shareOf(share, 'place');

  if (!isString(config)) {
    const none: TreeWrite[] = [];

    return none;
  }

  const { framework } = shareOf(share, 'eslint');
  const record: LinteljsRecord = {
    name: project.name,
    host: project.host,
    framework: isString(framework) ? framework : undefined,
    scripts: scriptsOf(packageFiles),
    gates: stringsOf(share, 'gate'),
    questions: project.questions,
    answers,
    translated: isString(i18n),
    versions: {
      ...VERSIONS,
      ...pinnedVersionsOf(share),
    },
  };
  const text = linteljsRecordWriter(record);
  const path = posix.join(config, RECORD_FILE);
  const written = [writeOf(path, text, 'assemble/write/linteljs-record')];

  return written;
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

// The install settings of every share; npm reads no file of its own.
export const managerFilesOf = (
  shares: readonly Share[],
  host: Host,
  packages: readonly string[],
  catalog: Readonly<Record<string, string>>,
): TreeWrite[] => {
  const share = installShareOf(shares);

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

export const generatedOf = (
  share: Share,
  answers: Answered,
  packageFiles: readonly TreeWrite[],
  project: RecordProject,
): TreeWrite[] => {
  const generated = [
    ...packageFiles,
    ...keyedOf(share),
    ...manifestsOf(share, answers),
    ...i18nConfigsOf(share, answers, project.dir),
    ...nuxtConfigsOf(share),
    ...linteljsRecordsOf(share, answers, packageFiles, project),
  ];

  return generated;
};
