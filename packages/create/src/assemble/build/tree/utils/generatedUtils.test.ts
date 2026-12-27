import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Host } from '@config/types';

import { type Question } from '@choices/read/manifest/manifestReader';

import { bunfigWriter } from '../../../write/bunfig/bunfigWriter';
import { eslintConfigWriter } from '../../../write/eslint-config/eslintConfigWriter';
import { expoConfigWriter } from '../../../write/expo-config/expoConfigWriter';
import { gitignoreWriter } from '../../../write/gitignore/gitignoreWriter';
import { i18nConfigWriter } from '../../../write/i18n-config/i18nConfigWriter';
import { inlangSettingsWriter } from '../../../write/inlang-settings/inlangSettingsWriter';
import { type LinteljsRecord, linteljsRecordWriter } from '../../../write/linteljs-record/linteljsRecordWriter';
import { manifestWriter } from '../../../write/manifest/manifestWriter';
import { nuxtConfigWriter } from '../../../write/nuxt-config/nuxtConfigWriter';
import { packageJsonWriter } from '../../../write/package-json/packageJsonWriter';
import { pnpmWorkspaceWriter } from '../../../write/pnpm-workspace/pnpmWorkspaceWriter';
import { providersWriter } from '../../../write/providers/providersWriter';
import { setupTestsWriter } from '../../../write/setup-tests/setupTestsWriter';
import { tsconfigWriter } from '../../../write/tsconfig/tsconfigWriter';
import { vscodeExtensionsWriter } from '../../../write/vscode-extensions/vscodeExtensionsWriter';
import { yarnrcWriter } from '../../../write/yarnrc/yarnrcWriter';
import { VERSIONS, WORKSPACE_GLOBS } from '../constants';

import {
  expoConfiguredOf,
  extensionsOf,
  generatedOf,
  keyedOf,
  maestroConfiguredOf,
  managerFilesOf,
  packageJsonOf,
  playwrightConfiguredOf,
  type RecordProject,
  writeOf,
} from './generatedUtils';

const hostOf = (packageManager: Host['packageManager']): Host => {
  const host: Host = {
    packageManager,
    packageManagerVersion: '4.9.0',
    nodeVersion: '26.0.0',
  };

  return host;
};

const PROJECT: RecordProject = {
  name: 'demo',
  dir: '.',
  host: hostOf('pnpm'),
  questions: [],
};

const share = {
  name: 'demo',
  dependencies: ['zod'],
};

describe('writeOf', () => {
  it('names a write by its path, content and source', () => {
    const write = writeOf('a.ts', 'text', 'kit/react');

    expect(write).toEqual({
      path: 'a.ts',
      content: 'text',
      source: 'kit/react',
    });
  });
});

describe('packageJsonOf', () => {
  it('writes package.json from the share for the host manager', () => {
    const write = packageJsonOf(share, hostOf('pnpm'), true);
    const text = packageJsonWriter(share, VERSIONS, 'pnpm', true);
    const expected = writeOf('package.json', text, 'assemble/write/package-json');

    expect(write).toEqual(expected);
  });
});

describe('extensionsOf', () => {
  it('recommends the extensions every project needs in one file', () => {
    const shares = [{ devDependencies: ['eslint'] }, { devDependencies: ['stylelint'] }];
    const projects = shares
      .map((held) => {
        const project = { share: held };

        return project;
      });
    const write = extensionsOf(projects);
    const text = vscodeExtensionsWriter(shares);
    const expected = writeOf('.vscode/extensions.json', text, 'assemble/write/vscode-extensions');

    expect(write).toEqual(expected);
  });
});

describe('managerFilesOf', () => {
  it('writes pnpm-workspace.yaml for pnpm', () => {
    const files = managerFilesOf([share], hostOf('pnpm'), WORKSPACE_GLOBS, { zod: '4.0.0' });
    const text = pnpmWorkspaceWriter(share, VERSIONS, WORKSPACE_GLOBS, { zod: '4.0.0' });
    const expected = [writeOf('pnpm-workspace.yaml', text, 'assemble/write/pnpm-workspace')];

    expect(files).toEqual(expected);
  });

  it('writes .yarnrc.yml from every share for yarn', () => {
    const root = { name: 'root' };
    const files = managerFilesOf([share, root], hostOf('yarn'), WORKSPACE_GLOBS, {});
    const text = yarnrcWriter([share, root], '4.9.0');
    const expected = [writeOf('.yarnrc.yml', text, 'assemble/write/yarnrc')];

    expect(files).toEqual(expected);
  });

  it('writes bunfig.toml for bun', () => {
    const files = managerFilesOf([share], hostOf('bun'), WORKSPACE_GLOBS, {});
    const text = bunfigWriter(share, VERSIONS);
    const expected = [writeOf('bunfig.toml', text, 'assemble/write/bunfig')];

    expect(files).toEqual(expected);
  });

  it('writes no file for npm', () => {
    const files = managerFilesOf([share], hostOf('npm'), WORKSPACE_GLOBS, {});

    expect(files).toEqual([]);
  });
});

describe('keyedOf', () => {
  it('writes each file whose key the share holds, the providers path from the framework', () => {
    const keyed = {
      framework: 'vue',
      eslint: { styling: 'css' },
      gitignore: ['dist'],
      providers: [],
      setupFiles: [],
      tsconfig: {},
    };

    const writes = keyedOf(keyed);
    const paths = writes
      .map(({ path }) => {
        return path;
      });
    const sources = writes
      .map(({ source }) => {
        return source;
      });
    const expected = [
      eslintConfigWriter(keyed.eslint),
      gitignoreWriter(keyed),
      providersWriter(keyed),
      setupTestsWriter(keyed),
      tsconfigWriter(keyed),
    ];
    const contents = writes
      .map(({ content }) => {
        return content;
      });

    expect(paths).toEqual([
      'eslint.config.ts',
      '.gitignore',
      'src/lib/providers/installProviders.ts',
      '__mocks__/setupTests.ts',
      'tsconfig.json',
    ]);

    expect(sources).toEqual([
      'assemble/write/eslint-config',
      'assemble/write/gitignore',
      'assemble/write/providers',
      'assemble/write/setup-tests',
      'assemble/write/tsconfig',
    ]);

    expect(contents).toEqual(expected);
  });

  it('writes nothing for a share holding no key', () => {
    const writes = keyedOf(share);

    expect(writes).toEqual([]);
  });
});

describe('generatedOf', () => {
  const manifestShare = {
    manifest: { name: 'demo' },
    manifestByBrowser: { firefox: { browser_specific_settings: {} } },
  };

  it('lists the package files, the keyed files and a manifest per answered browser', () => {
    const packageFile = writeOf('package.json', '{}', 'assemble/write/package-json');

    const answers = { browsers: ['chrome', 'firefox'] };

    const writes = generatedOf({ ...manifestShare, tsconfig: {} }, answers, [packageFile], PROJECT);
    const manifests = manifestWriter(manifestShare, ['chrome', 'firefox'])
      .map(({ path, content }) => {
        return writeOf(path, content, 'assemble/write/manifest');
      });
    const tsconfig = writeOf('tsconfig.json', tsconfigWriter({ tsconfig: {} }), 'assemble/write/tsconfig');
    const expected = [
      packageFile,
      tsconfig,
      ...manifests,
    ];

    expect(writes).toEqual(expected);
  });

  it('reads a single answered browser as a list of one', () => {
    const writes = generatedOf(manifestShare, { browsers: 'chrome' }, [], PROJECT);
    const expected = manifestWriter(manifestShare, ['chrome'])
      .map(({ path, content }) => {
        return writeOf(path, content, 'assemble/write/manifest');
      });

    expect(writes).toEqual(expected);
  });

  it('writes no manifest for a share without one', () => {
    const writes = generatedOf(share, {}, [], PROJECT);

    expect(writes).toEqual([]);
  });

  it('throws building a manifest from answers that name no browsers', () => {
    const building = () => {
      return generatedOf(manifestShare, {}, [], PROJECT);
    };

    expect(building).toThrow('the answers name no browsers');
  });
});

describe('generatedOf i18n config', () => {
  const i18nShare = { place: { i18n: 'src/i18n' } };

  it('writes the config into the placed i18n folder, English alone when no language was chosen', () => {
    const writes = generatedOf(i18nShare, {}, [], PROJECT);

    const text = i18nConfigWriter(['en']);

    const expected = [writeOf('src/i18n/config.ts', text, 'assemble/write/i18n-config')];
    expect(writes).toEqual(expected);
  });

  it('puts English first, whatever was chosen', () => {
    const writes = generatedOf(i18nShare, { languages: [
      'ja',
      'en',
      'ar',
    ] }, [], PROJECT);
    const contents = writes
      .map(({ content }) => {
        return content;
      });

    const expected = [i18nConfigWriter([
      'en',
      'ja',
      'ar',
    ])];
    expect(contents).toEqual(expected);
  });

  it('reads a single answered language as a list of one', () => {
    const writes = generatedOf(i18nShare, { languages: 'ko' }, [], PROJECT);
    const contents = writes
      .map(({ content }) => {
        return content;
      });

    const expected = [i18nConfigWriter(['en', 'ko'])];
    expect(contents).toEqual(expected);
  });

  it('writes no config for a share that places no i18n folder', () => {
    const writes = generatedOf({ place: { lib: 'src/lib' } }, { languages: ['ja'] }, [], PROJECT);

    expect(writes).toEqual([]);
  });
});

describe('expoConfiguredOf', () => {
  const template = "'com.anonymous.linteljs-project-name'\n    'expo-router',\n";
  const config = writeOf('app.config.ts', template, 'shells/expo/base/app.config.ts');
  const page = writeOf('src/app/index.tsx', "    'expo-router',\n", 'shells/expo/base/src/app/index.tsx');

  it('declares the languages in the app config alone, English first', () => {
    const writes = expoConfiguredOf([config, page], 'shop', { languages: ['ar'] });
    const text = expoConfigWriter(template, 'shop', ['en', 'ar']);

    const expected = [writeOf(config.path, text, config.source), page];
    expect(writes).toEqual(expected);
  });

  it.each([{}, { languages: [] }])('declares no language for %o', (answers) => {
    const writes = expoConfiguredOf([config, page], 'shop', answers);
    const text = expoConfigWriter(template, 'shop', []);

    const expected = [writeOf(config.path, text, config.source), page];
    expect(writes).toEqual(expected);
  });
});

describe('playwrightConfiguredOf', () => {
  it('gives the config the port the shell serves on, and leaves its neighbours', () => {
    const config = writeOf('playwright.config.ts', "'http://localhost:4173'", 'shared/e2e/playwright');
    const page = writeOf('src/main.ts', "'http://localhost:4173'", 'shells/next');
    const writes = playwrightConfiguredOf([config, page], { playwright: { port: 3000 } });
    const configured = writeOf(config.path, "'http://localhost:3000'", config.source);

    expect(writes).toEqual([configured, page]);
  });

  it('leaves a config that is no text', () => {
    const bytes = new Uint8Array([1]);
    const config = writeOf('playwright.config.ts', bytes, 'shared/e2e/playwright');
    const writes = playwrightConfiguredOf([config], { playwright: { port: 3000 } });

    expect(writes).toEqual([config]);
  });
});

describe('maestroConfiguredOf', () => {
  it('gives the flows the identifier of the app, and leaves their neighbours', () => {
    const template = 'appId: com.anonymous.linteljs-project-name\n';
    const flow = writeOf('e2e/home.yaml', template, 'shared/e2e/maestro');
    const page = writeOf('src/app/index.tsx', template, 'shells/expo');
    const writes = maestroConfiguredOf([flow, page], 'demo-app');
    const identified = writeOf(flow.path, 'appId: com.anonymous.demoapp\n', flow.source);

    expect(writes).toEqual([identified, page]);
  });
});

describe('generatedOf inlang settings', () => {
  const inlangShare = {
    place: { i18n: 'src/i18n' },
    devDependencies: ['@inlang/plugin-message-format'],
  };

  it('writes the settings after the config for a share that lists the plugin', () => {
    const writes = generatedOf(inlangShare, { languages: ['ja'] }, [], {
      ...PROJECT,
      dir: 'apps/web',
    });
    const config = i18nConfigWriter(['en', 'ja']);
    const settings = inlangSettingsWriter(['en', 'ja'], 'src/i18n', 'apps/web');

    const expected = [
      writeOf('src/i18n/config.ts', config, 'assemble/write/i18n-config'),
      writeOf('project.inlang/settings.json', settings, 'assemble/write/inlang-settings'),
    ];
    expect(writes).toEqual(expected);
  });
});

describe('generatedOf nuxt config', () => {
  it('writes the config from the share of a nuxt project', () => {
    const nuxtShare = { eslint: { framework: 'nuxt' } };
    const writes = generatedOf(nuxtShare, {}, [], PROJECT);
    const text = nuxtConfigWriter(nuxtShare);
    const nuxtConfig = writeOf('nuxt.config.ts', text, 'assemble/write/nuxt-config');

    expect(writes).toContainEqual(nuxtConfig);
  });
});

describe('generatedOf linteljs record', () => {
  const recordShare = {
    place: { config: 'src/config' },
    eslint: { framework: 'react' },
    gate: ['lint', 'typecheck'],
  };

  const recordOf = (record: Partial<LinteljsRecord>): string => {
    return linteljsRecordWriter({
      name: 'demo',
      host: hostOf('pnpm'),
      framework: 'react',
      scripts: {},
      gates: ['lint', 'typecheck'],
      questions: [],
      answers: {},
      translated: false,
      versions: VERSIONS,
      ...record,
    });
  };

  it('writes the record into the placed config folder, its gate read off the final package.json', () => {
    const scripts = {
      lint: 'eslint .',
      build: 'vite build',
    };
    const packageFile = writeOf('package.json', JSON.stringify({ scripts }), 'assemble/write/package-json');

    const writes = generatedOf(recordShare, {}, [packageFile], PROJECT);
    const text = recordOf({ scripts });

    const expected = writeOf('src/config/linteljs.ts', text, 'assemble/write/linteljs-record');
    expect(writes).toContainEqual(expected);
  });

  it('labels the answers by locale key and reads no framework where the share sets none', () => {
    const questions = [
      {
        key: 'styling',
        flag: 'styling',
        prompt: 'Styling',
        kind: 'choice',
        scope: 'project',
        default: 'css',
        values: {},
      } satisfies Question,
    ];
    const translatedShare = {
      place: {
        config: 'src/config',
        lib: 'src/lib',
      },
      gate: ['lint'],
    };
    const answers = { styling: 'css' };

    const writes = generatedOf({
      ...translatedShare,
      place: {
        ...translatedShare.place,
        i18n: 'src/i18n',
      },
    }, answers, [], {
      ...PROJECT,
      questions,
    });
    const record = writes
      .find(({ path }) => {
        return path === 'src/config/linteljs.ts';
      });
    const text = recordOf({
      framework: undefined,
      gates: ['lint'],
      questions,
      answers,
      translated: true,
    });

    expect(record?.content).toBe(text);
  });

  it('names the framework that renders within a meta-framework', () => {
    const writes = generatedOf({
      ...recordShare,
      framework: 'svelte',
      eslint: { framework: 'sveltekit' },
    }, {}, [], PROJECT);
    const text = recordOf({ framework: 'svelte' });
    const expected = writeOf('src/config/linteljs.ts', text, 'assemble/write/linteljs-record');

    expect(writes).toContainEqual(expected);
  });

  it('records the version a share pins for its own project', () => {
    const writes = generatedOf({
      place: { config: 'src/config' },
      eslint: { framework: 'react' },
      versions: { react: '19.3.0' },
    }, {}, [], PROJECT);
    const record = writes
      .find(({ path }) => {
        return path === 'src/config/linteljs.ts';
      });

    expect(record?.content).toContain("version: '19.3.0'");
  });

  it('writes no record for a share that places no config folder', () => {
    const writes = generatedOf({ gate: ['lint'] }, {}, [], PROJECT);

    expect(writes).toEqual([]);
  });

  it('throws on a package.json that is no object', () => {
    const packageFile = writeOf('package.json', '[]', 'assemble/write/package-json');

    const building = () => {
      return generatedOf(recordShare, {}, [packageFile], PROJECT);
    };

    expect(building).toThrow('package.json is not an object');
  });
});
