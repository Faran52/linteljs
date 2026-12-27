import { posix } from 'node:path';

import { isString } from 'es-toolkit';

import { type Host, type Language } from '@config/types';

import { type Content } from '@utils/contentUtils';

import { type Answered, type Question } from '@choices/read/manifest/manifestReader';

import { type TreeWrite } from '../../../../verify/constants';
import { installShareOf } from '../../../utils/installUtils';
import {
  pinnedVersionsOf,
  type Share,
  shareOf,
  stringsOf,
} from '../../../utils/shareUtils';
import { bunfigWriter } from '../../../write/bunfig/bunfigWriter';
import { eslintConfigWriter } from '../../../write/eslint-config/eslintConfigWriter';
import { expoConfigWriter } from '../../../write/expo-config/expoConfigWriter';
import { gitignoreWriter } from '../../../write/gitignore/gitignoreWriter';
import { i18nConfigWriter } from '../../../write/i18n-config/i18nConfigWriter';
import { INLANG_PLUGIN, INLANG_SETTINGS } from '../../../write/inlang-settings/constants';
import { inlangSettingsWriter } from '../../../write/inlang-settings/inlangSettingsWriter';
import { RECORD_FILE } from '../../../write/linteljs-record/constants';
import { type LinteljsRecord, linteljsRecordWriter } from '../../../write/linteljs-record/linteljsRecordWriter';
import { maestroWriter } from '../../../write/maestro/maestroWriter';
import { manifestWriter } from '../../../write/manifest/manifestWriter';
import { nuxtConfigWriter } from '../../../write/nuxt-config/nuxtConfigWriter';
import { packageJsonWriter } from '../../../write/package-json/packageJsonWriter';
import { playwrightWriter } from '../../../write/playwright/playwrightWriter';
import { pnpmWorkspaceWriter } from '../../../write/pnpm-workspace/pnpmWorkspaceWriter';
import { providersPathOf, providersWriter } from '../../../write/providers/providersWriter';
import { setupTestsWriter } from '../../../write/setup-tests/setupTestsWriter';
import { tsconfigWriter } from '../../../write/tsconfig/tsconfigWriter';
import { chosenLanguagesOf, languagesOf } from '../../../write/utils/languageUtils';
import { EXTENSIONS_PATH } from '../../../write/vscode-extensions/constants';
import { vscodeExtensionsWriter } from '../../../write/vscode-extensions/vscodeExtensionsWriter';
import { yarnrcWriter } from '../../../write/yarnrc/yarnrcWriter';
import {
  EXPO_CONFIG_PATH,
  VERSIONS,
  WORKSPACE_GLOBS,
} from '../constants';

import { rootScriptsIn } from './scriptUtils';

// What the generated files state beyond the share: the project's name and folder, the machine that made it and the
// questions asked.
export interface RecordProject {
  name: string;
  dir: string;
  host: Host;
  questions: readonly Question[];
}

interface Shared {
  readonly share: Share;
}

interface KeyedWriter {
  key: string;
  path: string
    | ((share: Share) => string);
  source: string;
  writer: (share: Share) => string;
}

export const writeOf = (path: string, content: Content, source: string): TreeWrite => {
  const write: TreeWrite = {
    path,
    content,
    source,
  };

  return write;
};

export const rewrittenOf = (write: TreeWrite, rewrite: (text: string) => string): TreeWrite => {
  const {
    path,
    content,
    source,
  } = write;

  if (!isString(content)) {
    return write;
  }

  const rewritten = rewrite(content);

  return writeOf(path, rewritten, source);
};

export const rewrittenAt = (
  writes: readonly TreeWrite[],
  path: string,
  rewrite: (text: string) => string,
): TreeWrite[] => {
  return writes
    .map((write) => {
      return write.path === path ? rewrittenOf(write, rewrite) : write;
    });
};

const eslintConfigOf = (share: Share): string => {
  const options = shareOf(share, 'eslint');

  return eslintConfigWriter(options);
};

// Each generated file past package.json and the manager's files is written only when a folder shares its key.
const KEYED_WRITERS: KeyedWriter[] = [
  {
    key: 'eslint',
    path: 'eslint.config.ts',
    source: 'assemble/write/eslint-config',
    writer: eslintConfigOf,
  },
  {
    key: 'gitignore',
    path: '.gitignore',
    source: 'assemble/write/gitignore',
    writer: gitignoreWriter,
  },
  {
    key: 'providers',
    path: providersPathOf,
    source: 'assemble/write/providers',
    writer: providersWriter,
  },
  {
    key: 'setupFiles',
    path: '__mocks__/setupTests.ts',
    source: 'assemble/write/setup-tests',
    writer: setupTestsWriter,
  },
  {
    key: 'tsconfig',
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

export const expoConfiguredOf = (
  writes: readonly TreeWrite[],
  name: string,
  answers: Answered,
): readonly TreeWrite[] => {
  const languages = chosenLanguagesOf(answers);

  return rewrittenAt(writes, EXPO_CONFIG_PATH, (text) => {
    return expoConfigWriter(text, name, languages);
  });
};

export const playwrightConfiguredOf = (
  writes: readonly TreeWrite[],
  share: Share,
): readonly TreeWrite[] => {
  return writes
    .map((write) => {
      return rewrittenOf(write, (text) => {
        return playwrightWriter(write.path, text, share);
      });
    });
};

export const maestroConfiguredOf = (
  writes: readonly TreeWrite[],
  name: string,
): readonly TreeWrite[] => {
  return writes
    .map((write) => {
      return rewrittenOf(write, (text) => {
        return maestroWriter(write.path, text, name);
      });
    });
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

// The ESLint option names a meta-framework or a host here, where the stack row takes the framework that renders.
const RENDERED_WITHIN = new Set(['sveltekit', 'vite-crx']);

const stackFrameworkOf = (share: Share): string | undefined => {
  const { framework: linted } = shareOf(share, 'eslint');
  const { framework: rendered } = share;
  const named = isString(linted) && RENDERED_WITHIN.has(linted) ? rendered : linted;

  return isString(named) && named !== 'none' ? named : undefined;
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

  const record: LinteljsRecord = {
    name: project.name,
    host: project.host,
    framework: stackFrameworkOf(share),
    scripts: rootScriptsIn(packageFiles),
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

export const extensionsOf = (projects: readonly Shared[]): TreeWrite => {
  const shares = projects
    .map(({ share }) => {
      return share;
    });
  const text = vscodeExtensionsWriter(shares);

  return writeOf(EXTENSIONS_PATH, text, 'assemble/write/vscode-extensions');
};

export const keyedOf = (share: Share): TreeWrite[] => {
  return KEYED_WRITERS
    .filter(({ key }) => {
      return Object.hasOwn(share, key);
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
  catalog: Readonly<Record<string, string>>,
): TreeWrite[] => {
  const share = installShareOf(shares);

  if (host.packageManager === 'pnpm') {
    const text = pnpmWorkspaceWriter(share, VERSIONS, WORKSPACE_GLOBS, catalog);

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
