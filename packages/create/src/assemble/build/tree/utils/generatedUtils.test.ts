import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Host } from '@config/types';

import { bunfigWriter } from '../../../write/bunfig/bunfigWriter';
import { eslintConfigWriter } from '../../../write/eslint-config/eslintConfigWriter';
import { gitignoreWriter } from '../../../write/gitignore/gitignoreWriter';
import { i18nConfigWriter } from '../../../write/i18n-config/i18nConfigWriter';
import { manifestWriter } from '../../../write/manifest/manifestWriter';
import { packageJsonWriter } from '../../../write/package-json/packageJsonWriter';
import { pnpmWorkspaceWriter } from '../../../write/pnpm-workspace/pnpmWorkspaceWriter';
import { providersWriter } from '../../../write/providers/providersWriter';
import { setupTestsWriter } from '../../../write/setup-tests/setupTestsWriter';
import { tsconfigWriter } from '../../../write/tsconfig/tsconfigWriter';
import { yarnrcWriter } from '../../../write/yarnrc/yarnrcWriter';
import { VERSIONS } from '../constants';

import {
  generatedOf,
  keyedOf,
  managerFilesOf,
  packageJsonOf,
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

describe('managerFilesOf', () => {
  it('writes pnpm-workspace.yaml for pnpm', () => {
    const files = managerFilesOf([share], hostOf('pnpm'), ['apps/*'], { zod: '4.0.0' });
    const text = pnpmWorkspaceWriter(share, VERSIONS, ['apps/*'], { zod: '4.0.0' });
    const expected = [writeOf('pnpm-workspace.yaml', text, 'assemble/write/pnpm-workspace')];

    expect(files).toEqual(expected);
  });

  it('writes .yarnrc.yml from every share for yarn', () => {
    const root = { name: 'root' };
    const files = managerFilesOf([share, root], hostOf('yarn'), [], {});
    const text = yarnrcWriter([share, root], '4.9.0');
    const expected = [writeOf('.yarnrc.yml', text, 'assemble/write/yarnrc')];

    expect(files).toEqual(expected);
  });

  it('writes bunfig.toml for bun', () => {
    const files = managerFilesOf([share], hostOf('bun'), [], {});
    const text = bunfigWriter(share, VERSIONS);
    const expected = [writeOf('bunfig.toml', text, 'assemble/write/bunfig')];

    expect(files).toEqual(expected);
  });

  it('writes no file for npm', () => {
    const files = managerFilesOf([share], hostOf('npm'), [], {});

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
    const eslintConfig = writes
      .find(({ path }) => {
        return path === 'eslint.config.ts';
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

    expect(eslintConfig?.source).toBe('assemble/write/eslint-config');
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

    const writes = generatedOf({ ...manifestShare, tsconfig: {} }, { browsers: ['chrome', 'firefox'] }, [packageFile]);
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
    const writes = generatedOf(manifestShare, { browsers: 'chrome' }, []);
    const expected = manifestWriter(manifestShare, ['chrome'])
      .map(({ path, content }) => {
        return writeOf(path, content, 'assemble/write/manifest');
      });

    expect(writes).toEqual(expected);
  });

  it('writes no manifest for a share without one', () => {
    const writes = generatedOf(share, {}, []);

    expect(writes).toEqual([]);
  });

  it('throws building a manifest from answers that name no browsers', () => {
    const building = () => {
      return generatedOf(manifestShare, {}, []);
    };

    expect(building).toThrow('the answers name no browsers');
  });
});

describe('generatedOf i18n config', () => {
  const i18nShare = { place: { i18n: 'src/i18n' } };

  it('writes the config into the placed i18n folder, English alone when no language was chosen', () => {
    const writes = generatedOf(i18nShare, {}, []);

    const text = i18nConfigWriter(['en']);

    const expected = [writeOf('src/i18n/config.ts', text, 'assemble/write/i18n-config')];
    expect(writes).toEqual(expected);
  });

  it('puts English first, whatever was chosen', () => {
    const writes = generatedOf(i18nShare, { languages: [
      'ja',
      'en',
      'ar',
    ] }, []);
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
    const writes = generatedOf(i18nShare, { languages: 'ko' }, []);
    const contents = writes
      .map(({ content }) => {
        return content;
      });

    const expected = [i18nConfigWriter(['en', 'ko'])];
    expect(contents).toEqual(expected);
  });

  it('writes no config for a share that places no i18n folder', () => {
    const writes = generatedOf({ place: { lib: 'src/lib' } }, { languages: ['ja'] }, []);

    expect(writes).toEqual([]);
  });

  it('throws on a language the answers should not hold', () => {
    const building = () => {
      return generatedOf(i18nShare, { languages: ['xx'] }, []);
    };

    expect(building).toThrow('the answers name an unknown language xx');
  });
});
