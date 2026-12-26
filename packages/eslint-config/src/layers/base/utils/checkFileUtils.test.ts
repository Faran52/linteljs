import { ruleIdsFor } from '@mocks/lintText';
import { shellFolderNaming } from '@mocks/shellNaming';
import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Layer, type NamingMap } from '../../../types';
import html from '../../html/htmlLayer';
import base from '../baseLayer';

import { buildNaming } from './checkFileUtils';

const NAMING: NamingMap = {
  'src/components/**/*.tsx': 'PASCAL_CASE',
  'src/**/*.ts': 'CAMEL_CASE',
};

const FOLDER_NAMING: NamingMap = { 'src/**/': 'KEBAB_CASE' };

const layer = (): Layer => {
  const built = base({
    naming: NAMING,
    folderNaming: FOLDER_NAMING,
  });

  return built;
};

const SOURCE = 'export const value = 1;\n';

describe('buildNaming', () => {
  it('returns nothing when neither map is supplied', () => {
    const naming = buildNaming();
    expect(naming).toEqual([]);
  });

  it('derives its files glob from the maps rather than restating src', () => {
    const [config] = buildNaming(NAMING, FOLDER_NAMING);

    const expected = [
      'src/components/**/*.tsx',
      'src/**/*.ts',
      'src/**/*',
    ];
    expect(config?.files).toEqual(expected);
  });

  it('omits the folder rule when only filenames are configured', () => {
    const [config] = buildNaming(NAMING);

    expect(config?.rules).toHaveProperty('check-file/filename-naming-convention');
    expect(config?.rules).not.toHaveProperty('check-file/folder-naming-convention');
  });

  it('omits the filename rule when only folders are configured', () => {
    const [config] = buildNaming(undefined, FOLDER_NAMING);

    const expected = ['src/**/*'];
    expect(config?.files).toEqual(expected);
    expect(config?.rules).toHaveProperty('check-file/folder-naming-convention');
    expect(config?.rules).not.toHaveProperty('check-file/filename-naming-convention');
  });
});

describe('base: check-file', () => {
  it('accepts a PascalCase component and a camelCase module', async () => {
    const ruleIds = await ruleIdsFor(layer(), SOURCE, 'src/components/ui/Widget.tsx');
    expect(ruleIds).not.toContain('check-file/filename-naming-convention');

    const layerRuleIds = await ruleIdsFor(layer(), SOURCE, 'src/lib/utils/formatDate.ts');
    expect(layerRuleIds).not.toContain('check-file/filename-naming-convention');
  });

  it('reports a kebab-case module where camelCase is configured', async () => {
    const ruleIds = await ruleIdsFor(layer(), SOURCE, 'src/lib/utils/format-date.ts');
    expect(ruleIds).toContain('check-file/filename-naming-convention');
  });

  it('judges a test file on the name before the middle extension', async () => {
    const ruleIds = await ruleIdsFor(layer(), SOURCE, 'src/lib/utils/formatDate.test.ts');
    expect(ruleIds).not.toContain('check-file/filename-naming-convention');
  });

  it('reports a folder that is not kebab-case', async () => {
    const ruleIds = await ruleIdsFor(layer(), SOURCE, 'src/lib/dateUtils/formatDate.ts');
    expect(ruleIds).toContain('check-file/folder-naming-convention');
  });

  it('judges a file outside the script globs without losing the plugin', async () => {
    const withHtml = [...layer(), ...html()];

    const ruleIds = await ruleIdsFor(withHtml, '<!doctype html>\n', 'src/themeTokens/index.html');
    expect(ruleIds).toContain('check-file/folder-naming-convention');
  });

  it('enforces nothing when no naming map is passed', async () => {
    const ruleIds = await ruleIdsFor(base(), SOURCE, 'src/lib/utils/format-date.ts');

    expect(ruleIds).not.toContain('check-file/filename-naming-convention');
    expect(ruleIds).not.toContain('check-file/folder-naming-convention');
  });
});

const refusedFolders = async (shell: string, folders: string[]): Promise<string[]> => {
  const folderNaming = await shellFolderNaming(shell);
  const config = base({ folderNaming });
  const refused: string[] = [];

  for (const folder of folders) {
    const ruleIds = await ruleIdsFor(config, SOURCE, `${folder}/card.ts`);

    if (ruleIds.includes('check-file/folder-naming-convention')) {
      refused.push(folder);
    }
  }

  return refused;
};

const BRACKETED = [
  '(group)',
  '[id]',
  '[...rest]',
  '[[slug]]',
];

// The names each router's own docs give a folder.
const ROUTE_FOLDERS: [string, string, string[]][] = [
  [
    'vite-react',
    'src/routes',
    [
      '$postId',
      '_authenticated',
      '_pathlessLayout',
      '-components',
      '(app)',
      '{-$category}',
      'storage-{$postId}',
      'v{-$version}',
      'posts_',
      'script[.]js',
    ],
  ],
  [
    'next',
    'src/app',
    [
      ...BRACKETED,
      '[[...slug]]',
      '@modal',
      '@teamMembers',
      '_components',
      '_folderName',
      '%5Fprivate',
      '(.)photo',
      '(..)photo',
      '(..)(..)photo',
      '(...)photo',
      '(.)[photoId]',
    ],
  ],
  [
    'sveltekit',
    'src/routes',
    [
      ...BRACKETED,
      '[id=integer]',
      '[[lang=locale]]',
      'foo-[c]',
      '[a]-[b]',
      '[x+3a]-[x+29]',
      '[x+2e]well-known',
    ],
  ],
  [
    'nuxt',
    'src/pages',
    [
      ...BRACKETED,
      'users-[group]',
    ],
  ],
  [
    'expo',
    'src/app',
    [
      '(tabs)',
      '(home,search)',
      '[userId]',
      '[...rest]',
    ],
  ],
  [
    'astro',
    'src/pages',
    [
      '[lang]',
      '[...path]',
      '[lang]-[version]',
      '_hidden-directory',
      'pt-br',
      'zh-CN',
    ],
  ],
];

describe('the folder names of the shells', () => {
  it.each(ROUTE_FOLDERS)('accepts in %s what its router names a folder in %s', async (shell, routes, names) => {
    const folders = names
      .flatMap((name) => {
        const placed = [`${routes}/${name}`, `${routes}/shop/${name}/cart`];

        return placed;
      });
    const refused = await refusedFolders(shell, folders);

    expect(refused).toEqual([]);
  });

  it.each(ROUTE_FOLDERS)('holds every other folder of %s to kebab-case, %s included', async (shell, routes) => {
    const folders = [
      `${routes}/userProfile`,
      `${routes}/shop/UserProfile`,
      'src/lib/userProfile',
      'src/Lib',
      'src/lib/_private',
      'src/lib/@slot',
      'src/lib/$id',
      'src/lib/-ignored',
      'src/lib/zh-CN',
      'src/lib/foo-[c]',
      'src/lib/(.)photo',
    ];
    const refused = await refusedFolders(shell, folders);

    expect(refused).toEqual(folders);
  });

  it.each([
    'angular-cli',
    'typescript',
    'vite-crx',
    'vite-solid',
    'vite-vue',
  ])('holds %s, which routes by no folder, to kebab-case', async (shell) => {
    const refused = await refusedFolders(shell, [
      'src/pages/home',
      'src/pages/_home',
      'src/routes/$id',
    ]);

    expect(refused).toEqual(['src/pages/_home', 'src/routes/$id']);
  });
});
