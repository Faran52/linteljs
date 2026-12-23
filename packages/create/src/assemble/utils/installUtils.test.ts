import {
  describe,
  expect,
  it,
} from 'vitest';

import { type PackageManager } from '@config/types';

import {
  allowedBuildsOf,
  installRecordedOf,
  installShareOf,
  type Override,
  overridesOf,
} from './installUtils';
import { type Share } from './shareUtils';

const VERSIONS = {
  '@emnapi/core': '1.11.0',
  '@emnapi/runtime': '1.12.0',
  'lightningcss': '1.30.1',
};

const PINS = [
  {
    parent: 'react-native-css',
    name: 'lightningcss',
  },
  {
    parent: '@oxc-parser/binding-wasm32-wasi',
    name: '@emnapi/runtime',
  },
  {
    parent: '@oxc-parser/binding-wasm32-wasi',
    name: '@emnapi/core',
  },
];

const PINNED: Share = { overrides: PINS };

const NESTED = { overrides: {
  '@oxc-parser/binding-wasm32-wasi': {
    '@emnapi/core': '1.11.0',
    '@emnapi/runtime': '1.12.0',
  },
  'react-native-css': { lightningcss: '1.30.1' },
} };

describe('overridesOf', () => {
  it('reads each override at its catalog version, sorted by parent then name', () => {
    const overrides = overridesOf(PINNED, VERSIONS);
    const expected = [
      {
        parent: '@oxc-parser/binding-wasm32-wasi',
        name: '@emnapi/core',
        version: '1.11.0',
      },
      {
        parent: '@oxc-parser/binding-wasm32-wasi',
        name: '@emnapi/runtime',
        version: '1.12.0',
      },
      {
        parent: 'react-native-css',
        name: 'lightningcss',
        version: '1.30.1',
      },
    ];

    expect(overrides).toEqual(expected);
  });

  it('reads none from a share that lists none', () => {
    const overrides = overridesOf({}, VERSIONS);

    expect(overrides).toEqual([]);
  });

  it('throws on an override with no catalog version, naming it', () => {
    const reading = (): Override[] => {
      return overridesOf({ overrides: [
        {
          parent: 'parent',
          name: 'unpinned',
        },
      ] }, VERSIONS);
    };

    expect(reading).toThrow('unpinned has no version');
  });

  it('throws on overrides that are not a list of objects', () => {
    const notList = (): Override[] => {
      return overridesOf({ overrides: 'lightningcss' }, VERSIONS);
    };

    const notObjects = (): Override[] => {
      return overridesOf({ overrides: ['lightningcss'] }, VERSIONS);
    };

    expect(notList).toThrow('share key overrides must be a list');
    expect(notObjects).toThrow('share key overrides must list objects');
  });
});

describe('allowedBuildsOf', () => {
  it('sorts the packages the share lists', () => {
    const allowed = allowedBuildsOf({ allowBuilds: ['msw', '@swc/core'] });

    expect(allowed).toEqual(['@swc/core', 'msw']);
  });
});

describe('installRecordedOf', () => {
  const cases: [PackageManager, Share][] = [
    ['npm', NESTED],
    ['bun', NESTED],
    [
      'yarn',
      { resolutions: {
        '@oxc-parser/binding-wasm32-wasi/@emnapi/core': '1.11.0',
        '@oxc-parser/binding-wasm32-wasi/@emnapi/runtime': '1.12.0',
        'react-native-css/lightningcss': '1.30.1',
      } },
    ],
    ['pnpm', {}],
  ];

  it.each(cases)('pins the project\'s overrides in the root package the way %s reads them', (manager, fields) => {
    const rootShare: Share = {
      package: { private: true },
      scripts: { lint: 'eslint .' },
    };
    const recorded = installRecordedOf(rootShare, PINNED, VERSIONS, manager);
    const expected = {
      package: {
        private: true,
        ...fields,
      },
      scripts: { lint: 'eslint .' },
    };

    expect(recorded).toEqual(expected);
  });

  const allowlists: [PackageManager, Share][] = [
    [
      'npm',
      { allowScripts: {
        '@swc/core': true,
        'msw': true,
      } },
    ],
    ['bun', { trustedDependencies: ['@swc/core', 'msw'] }],
    ['yarn', {}],
    ['pnpm', {}],
  ];

  it.each(allowlists)('allows the project\'s install scripts the way %s reads them', (manager, fields) => {
    const recorded = installRecordedOf({}, { allowBuilds: ['msw', '@swc/core'] }, VERSIONS, manager);

    expect(recorded).toEqual({ package: fields });
  });

  const managers: PackageManager[] = ['npm', 'bun'];

  it.each(managers)('writes no field for a %s project that pins and allows nothing', (manager) => {
    const recorded = installRecordedOf({}, {}, VERSIONS, manager);

    expect(recorded).toEqual({ package: {} });
  });
});

describe('installShareOf', () => {
  it('joins the install lists of every share, each entry once, and no other key', () => {
    const first: Share = {
      port: 1,
      dependencies: ['react'],
      allowBuilds: ['msw', 'sharp'],
      releaseAgeExclude: ['expo'],
      overrides: [
        {
          parent: 'react-native-css',
          name: 'lightningcss',
        },
      ],
    };
    const second: Share = {
      port: 2,
      allowBuilds: ['sharp', 'esbuild'],
      overrides: PINS,
    };
    const joined = installShareOf([first, second]);

    expect(joined).toStrictEqual({
      allowBuilds: [
        'msw',
        'sharp',
        'esbuild',
      ],
      releaseAgeExclude: ['expo'],
      overrides: PINS,
    });
  });

  it('is empty for shares that set none', () => {
    const joined = installShareOf([{ port: 1 }]);

    expect(joined).toStrictEqual({});
  });
});
