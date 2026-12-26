import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  catalogOf,
  hostRecordedOf,
  isInteger,
  isShare,
  mergedShare,
  pinnedVersionsOf,
  releaseAgeExcludedOf,
  shareMergeOf,
  shareOf,
  stringOf,
  stringRecordOf,
  stringsOf,
  underlaidShare,
  workspacesCataloguedOf,
} from './shareUtils';

describe('isShare', () => {
  it('takes an object and refuses a list or null', () => {
    const object = isShare({});
    const list = isShare([]);
    const empty = isShare(null);

    expect(object).toBe(true);
    expect(list).toBe(false);
    expect(empty).toBe(false);
  });
});

describe('isInteger', () => {
  it.each([
    [300, true],
    [1.5, false],
    ['300', false],
    [undefined, false],
  ])('reads %s as %s', (value, expected) => {
    const read = isInteger(value);

    expect(read).toBe(expected);
  });
});

describe('mergedShare', () => {
  it('merges objects deep, joins lists without repeats and keeps equal values', () => {
    const left = {
      package: { dependencies: { react: '^19.0.0' } },
      css: ['a', 'b'],
      flag: true,
    };
    const right = {
      package: { dependencies: { zod: '^4.0.0' } },
      css: ['b', 'c'],
      flag: true,
      extra: 1,
    };

    const merged = mergedShare(left, right);

    expect(merged).toEqual({
      package: {
        dependencies: {
          react: '^19.0.0',
          zod: '^4.0.0',
        },
      },
      css: [
        'a',
        'b',
        'c',
      ],
      flag: true,
      extra: 1,
    });
  });

  it('refuses one key at two values, naming its path', () => {
    const left = { package: { dependencies: { react: '^19.0.0' } } };
    const right = { package: { dependencies: { react: '^18.0.0' } } };

    const merging = (): void => {
      mergedShare(left, right);
    };

    expect(merging).toThrow('package.dependencies.react is "^19.0.0" in one drawer and "^18.0.0" in another');
  });
});

describe('shareMergeOf', () => {
  it('collects every clash, keeps the left value and still merges the rest', () => {
    const left = {
      scripts: { dev: 'vite', build: 'vite build' },
      flag: true,
    };
    const right = {
      scripts: { dev: 'next dev', lint: 'eslint' },
      flag: false,
    };

    const { merged, clashes } = shareMergeOf(left, right);

    expect(clashes).toEqual([
      'scripts.dev is "vite" in one drawer and "next dev" in another',
      'flag is true in one drawer and false in another',
    ]);

    expect(merged).toEqual({
      scripts: {
        dev: 'vite',
        build: 'vite build',
        lint: 'eslint',
      },
      flag: true,
    });
  });

  it.each([
    [
      'a list and a string',
      ['a'],
      'b',
      '["a"] in one drawer and "b"',
    ],
    [
      'a string and a list',
      'a',
      ['b'],
      '"a" in one drawer and ["b"]',
    ],
    [
      'an object and a string',
      { a: 1 },
      'b',
      '{"a":1} in one drawer and "b"',
    ],
    [
      'a string and an object',
      'a',
      { b: 1 },
      '"a" in one drawer and {"b":1}',
    ],
  ])('reports %s at one key, the left kept', (_, left, right, values) => {
    const { merged, clashes } = shareMergeOf({ css: left }, { css: right });

    expect(clashes).toEqual([`css is ${values} in another`]);
    expect(merged).toEqual({ css: left });
  });
});

describe('underlaidShare', () => {
  it('leads with the under keys and list items, the over value kept where the two differ', () => {
    const under = {
      scripts: { lint: 'eslint', prepare: ['husky'] },
      gitignore: ['node_modules/'],
      defaults: { typeSafety: 'strict', agents: ['claude-code'] },
    };
    const over = {
      gate: ['lint'],
      scripts: { build: 'tsdown', prepare: ['msw init'] },
      gitignore: ['dist', 'node_modules/'],
      defaults: { typeSafety: 'relaxed' },
    };

    const merged = underlaidShare(under, over);
    const keys = Object.keys(merged);
    const scriptKeys = Object.keys(shareOf(merged, 'scripts'));

    expect(keys).toEqual([
      'scripts',
      'gitignore',
      'defaults',
      'gate',
    ]);

    expect(scriptKeys).toEqual([
      'lint',
      'prepare',
      'build',
    ]);

    expect(merged).toEqual({
      scripts: {
        lint: 'eslint',
        prepare: ['husky', 'msw init'],
        build: 'tsdown',
      },
      gitignore: ['node_modules/', 'dist'],
      defaults: { typeSafety: 'relaxed', agents: ['claude-code'] },
      gate: ['lint'],
    });
  });
});

describe('shareOf', () => {
  it('reads an object, an empty one when absent, and refuses another shape', () => {
    const share = {
      eslint: { react: true },
      css: ['a'],
    };

    const present = shareOf(share, 'eslint');
    const absent = shareOf(share, 'routes');

    const reading = (): void => {
      shareOf(share, 'css');
    };

    expect(present).toEqual({ react: true });
    expect(absent).toEqual({});
    expect(reading).toThrow('share key css must be an object');
  });
});

describe('stringsOf', () => {
  it('reads a list of strings, an empty one when absent, and refuses another shape', () => {
    const share = {
      css: ['a'],
      mixed: ['a', 1],
      flag: true,
    };

    const present = stringsOf(share, 'css');
    const absent = stringsOf(share, 'locales');

    const mixed = (): void => {
      stringsOf(share, 'mixed');
    };

    const scalar = (): void => {
      stringsOf(share, 'flag');
    };

    expect(present).toEqual(['a']);
    expect(absent).toEqual([]);
    expect(mixed).toThrow('share key mixed must be a list of strings');
    expect(scalar).toThrow('share key flag must be a list of strings');
  });
});

describe('stringRecordOf', () => {
  it('reads names to strings and refuses another value', () => {
    const share = {
      scripts: { dev: 'vite' },
      bad: { dev: 1 },
    };

    const present = stringRecordOf(share, 'scripts');

    const reading = (): void => {
      stringRecordOf(share, 'bad');
    };

    expect(present).toEqual({ dev: 'vite' });
    expect(reading).toThrow('share key bad must map names to strings');
  });
});

describe('stringOf', () => {
  it('reads a string and refuses an absent or other value', () => {
    const share = {
      cssFile: 'src/index.css',
      flag: true,
    };

    const present = stringOf(share, 'cssFile');

    const absent = (): void => {
      stringOf(share, 'routesFile');
    };

    const scalar = (): void => {
      stringOf(share, 'flag');
    };

    expect(present).toBe('src/index.css');
    expect(absent).toThrow('share key routesFile must be a string');
    expect(scalar).toThrow('share key flag must be a string');
  });
});

describe('releaseAgeExcludedOf', () => {
  const versions = {
    'lightningcss': '1.30.1',
    'typescript': '~6.0.3',
    '@nuxt/test-utils': '^4.5.0',
    'wide': '>=1.0.0',
    'either': '1.0.0 || 2.0.0',
    'jsdom': '^26.10.12',
    'vite': '8.0.0-beta.12',
  };

  it('names each excluded package at the lowest version of its range, sorted', () => {
    const excluded = releaseAgeExcludedOf({ releaseAgeExclude: [
      'typescript',
      'lightningcss',
      '@nuxt/test-utils',
    ] }, versions);

    expect(excluded).toEqual([
      '@nuxt/test-utils@4.5.0',
      'lightningcss@1.30.1',
      'typescript@6.0.3',
    ]);
  });

  it('reads fields of several digits and a prerelease whole', () => {
    const excluded = releaseAgeExcludedOf({ releaseAgeExclude: ['jsdom', 'vite'] }, versions);

    expect(excluded).toEqual(['jsdom@26.10.12', 'vite@8.0.0-beta.12']);
  });

  it('refuses a package with no version or a range that is not a single version', () => {
    const unpinned = (): void => {
      releaseAgeExcludedOf({ releaseAgeExclude: ['unpinned'] }, versions);
    };

    const ranged = (): void => {
      releaseAgeExcludedOf({ releaseAgeExclude: ['wide'] }, versions);
    };

    const either = (): void => {
      releaseAgeExcludedOf({ releaseAgeExclude: ['either'] }, versions);
    };

    expect(unpinned).toThrow('unpinned has no version');
    expect(either).toThrow('either pins 1.0.0 || 2.0.0, not a single version');
    expect(ranged).toThrow('wide pins >=1.0.0, not a single version');
  });
});

describe('pinnedVersionsOf', () => {
  it('reads the ranges a share pins, none when it pins nothing', () => {
    const pinned = pinnedVersionsOf({ versions: { react: '19.3.0' } });
    const none = pinnedVersionsOf({});

    expect(pinned).toEqual({ react: '19.3.0' });
    expect(none).toEqual({});
  });
});

describe('catalogOf', () => {
  const versions = {
    'vite': '^8.4.2',
    'qs': '^6.15.1',
    '@types/node': '^26.0.0',
  };

  it('lists every dependency of every share once at its version, sorted', () => {
    const catalog = catalogOf([
      {
        dependencies: ['vite'],
        devDependencies: ['qs'],
      },
      { devDependencies: ['vite', '@types/node'] },
    ], versions);
    const entries = Object.entries(catalog);

    expect(entries).toEqual([
      ['@types/node', '^26.0.0'],
      ['qs', '^6.15.1'],
      ['vite', '^8.4.2'],
    ]);
  });

  it('leaves out a name each share installing it pins, and keeps the shared version for the rest', () => {
    const pinned = {
      dependencies: ['vite', 'qs'],
      versions: {
        vite: '8.0.0',
        qs: '6.0.0',
      },
    };
    const catalog = catalogOf([pinned, { dependencies: ['vite'] }], versions);

    expect(catalog).toEqual({ vite: '^8.4.2' });
  });

  it('refuses a dependency with no version', () => {
    const unpinned = (): void => {
      catalogOf([{ dependencies: ['unpinned'] }], versions);
    };

    expect(unpinned).toThrow('unpinned has no version');
  });
});

describe('workspacesCataloguedOf', () => {
  it('moves the package\'s workspace globs beside the catalog, keeping every other key', () => {
    const share = workspacesCataloguedOf({
      package: {
        private: true,
        workspaces: ['apps/*'],
      },
      scripts: { check: 'bun run lint' },
    }, { vite: '^8.4.2' });
    const expected = {
      package: {
        private: true,
        workspaces: {
          packages: ['apps/*'],
          catalog: { vite: '^8.4.2' },
        },
      },
      scripts: { check: 'bun run lint' },
    };

    expect(share).toEqual(expected);
  });
});

describe('hostRecordedOf', () => {
  it('records the manager, its exact version and the floors in the package, keeping every other key', () => {
    const share = hostRecordedOf({
      package: { private: true },
      scripts: { check: 'yarn lint' },
    }, {
      packageManager: 'yarn',
      packageManagerVersion: '4.12.0',
      nodeVersion: '26.0.0',
    });
    const expected = {
      package: {
        private: true,
        packageManager: 'yarn@4.12.0',
        engines: {
          node: '>=22.18.0',
          yarn: '>=4.0.0',
        },
        devEngines: {
          packageManager: {
            name: 'yarn',
            onFail: 'error',
          },
        },
      },
      scripts: { check: 'yarn lint' },
    };

    expect(share).toEqual(expected);
  });

  it('writes no packageManager field for bun', () => {
    const share = hostRecordedOf({}, {
      packageManager: 'bun',
      packageManagerVersion: '1.4.0',
      nodeVersion: '26.0.0',
    });
    const recorded = shareOf(share, 'package');
    const expected = {
      engines: {
        node: '>=22.18.0',
        bun: '>=1.4.0',
      },
      devEngines: {
        packageManager: {
          name: 'bun',
          onFail: 'error',
        },
      },
    };

    expect(recorded).toEqual(expected);
  });
});
