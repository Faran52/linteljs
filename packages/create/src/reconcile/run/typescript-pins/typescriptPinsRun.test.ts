import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';

import { type Change, type World } from '../../types';
import { isBehind, isUnjudgedTypescript } from '../utils/moveUtils';

import { typescriptPinIn, typescriptPinsRun } from './typescriptPinsRun';

const SETTINGS = 'pnpm-workspace.yaml';

const worldOf = (manifest: Share, settings?: string): World => {
  const world = new Map([['package.json', JSON.stringify(manifest, null, 2)]]);

  if (settings !== undefined) {
    world.set(SETTINGS, settings);
  }

  return world;
};

const isRefused = (range: string): boolean => {
  return isBehind(range, '6.0') || isUnjudgedTypescript('typescript', range);
};

const manifestChange = (manifest: Share): Change => {
  const change: Change = {
    kind: 'update',
    path: 'package.json',
    content: `${JSON.stringify(manifest, null, 2)}\n`,
    needsApproval: false,
  };

  return change;
};

const SAID = 'linteljs requires TypeScript 6, and these pins would install another whatever package.json lists, so '
  + 'they move too:';

describe('typescriptPinIn', () => {
  it.each<[string, World, string | undefined]>([
    [
      'an override of npm or Bun',
      worldOf({ overrides: { typescript: '5.9.3' } }),
      '5.9.3',
    ],
    [
      'one of a package that pins what it installs too',
      worldOf({
        overrides: {
          typescript: {
            '.': '5.9.3',
            'semver': '7.0.0',
          },
        },
      }),
      '5.9.3',
    ],
    [
      'an override of pnpm in package.json',
      worldOf({ pnpm: { overrides: { typescript: '5.9.3' } } }),
      '5.9.3',
    ],
    [
      'a resolution',
      worldOf({ resolutions: { '**/typescript': '5.9.3' } }),
      '5.9.3',
    ],
    [
      'an override in the pnpm settings',
      worldOf({}, "overrides:\n  'typescript': '5.9.3'\n"),
      '5.9.3',
    ],
    [
      'an override in the pnpm settings on one line',
      worldOf({}, 'overrides: { semver: 7.0.0, "typescript@>=5": 5.9.3 }\n'),
      '5.9.3',
    ],
    [
      'none in pnpm settings that override nothing',
      worldOf({}, 'overrides: {}\ncatalog: { typescript: ~5.9.3 }\n'),
      undefined,
    ],
    [
      'the range its catalog holds',
      worldOf({}, 'overrides:\n  typescript: "catalog:"\ncatalog:\n  typescript: ~5.8.0\n'),
      '~5.8.0',
    ],
    [
      'none where the default catalog it names lacks one',
      worldOf({}, 'overrides:\n  typescript: "catalog:"\ncatalog:\n  vite: ^8.0.0\n'),
      undefined,
    ],
    [
      'a selector that takes 6',
      worldOf({ overrides: { 'typescript@>=5': '5.9.3' } }),
      '5.9.3',
    ],
    [
      'none where the pin follows the range the project lists',
      worldOf({ overrides: { typescript: '$typescript' } }),
      undefined,
    ],
    [
      'none of another package, or for the versions below 6',
      worldOf({
        overrides: {
          'knip': { typescript: '5.9.3' },
          'knip>typescript': '5.9.3',
          'typescript@<6': '5.9.3',
          'typescript-eslint': '8.0.0',
        },
        resolutions: {
          'knip/typescript': '5.9.3',
          'typescript@npm:^5.0.0': '5.9.3',
        },
      }),
      undefined,
    ],
    [
      'a prerelease',
      worldOf({ overrides: { typescript: '5.9.0-beta' } }),
      '5.9.0-beta',
    ],
    [
      'none in an override that names no package',
      worldOf({}, 'overrides: 5.9.3\n'),
      undefined,
    ],
    [
      'none in a project with no package.json',
      new Map(),
      undefined,
    ],
  ])('reads %s', (_, world, expected) => {
    const pin = typescriptPinIn(world);

    expect(pin).toBe(expected);
  });
});

describe('typescriptPinsRun', () => {
  it('moves each pin over what the run writes, and names where it was', () => {
    const world = worldOf({}, "# mine\noverrides:\n  typescript: '5.9.3' # held\n  zod: 3.0.0\n");
    const removal: Change = {
      kind: 'remove',
      path: 'old.ts',
      needsApproval: false,
    };
    const written = manifestChange({
      name: 'mine',
      overrides: {
        typescript: {
          '.': '5.9.3',
          'semver': '5.7.2',
        },
        zod: '3.0.0',
      },
      pnpm: {
        overrides: { typescript: '^5.0.0' },
        patchedDependencies: {},
      },
      resolutions: {
        'typescript': '5.9.3',
        'typescript@npm:^6.0.0': false,
      },
    });
    const { changes, notices } = typescriptPinsRun(world, [removal, written], isRefused);

    expect(changes).toStrictEqual([
      removal,
      manifestChange({
        name: 'mine',
        overrides: {
          typescript: {
            '.': '~6.0.3',
            'semver': '5.7.2',
          },
          zod: '3.0.0',
        },
        pnpm: {
          overrides: { typescript: '~6.0.3' },
          patchedDependencies: {},
        },
        resolutions: {
          'typescript': '~6.0.3',
          'typescript@npm:^6.0.0': false,
        },
      }),
      {
        kind: 'update',
        path: SETTINGS,
        content: "# mine\noverrides:\n  typescript: '~6.0.3' # held\n  zod: 3.0.0\n",
        needsApproval: false,
      },
    ]);

    expect(notices).toStrictEqual([`${SAID}
    package.json pnpm.overrides: ^5.0.0 -> ~6.0.3
    package.json overrides: 5.9.3 -> ~6.0.3
    package.json resolutions: 5.9.3 -> ~6.0.3
    pnpm-workspace.yaml overrides: 5.9.3 -> ~6.0.3`]);
  });

  it('writes a package.json the run left as it was', () => {
    const world = worldOf({ resolutions: { typescript: '5.9.3' } });
    const { changes } = typescriptPinsRun(world, [], isRefused);

    expect(changes).toStrictEqual([manifestChange({ resolutions: { typescript: '~6.0.3' } })]);
  });

  it('moves a pin on a catalog that stays on 5, and none on one the run moves', () => {
    const held = 'overrides:\n  typescript: "catalog:"\ncatalog:\n  typescript: ~5.9.3\n';
    const world = worldOf({}, held);
    const moved: Change = {
      kind: 'update',
      path: SETTINGS,
      content: held.replace('~5.9.3', '~6.0.3'),
      needsApproval: true,
    };
    const left = typescriptPinsRun(world, [], isRefused);
    const followed = typescriptPinsRun(world, [moved], isRefused);

    expect(left.changes).toStrictEqual([{
      kind: 'update',
      path: SETTINGS,
      content: held.replace('catalog:"', '~6.0.3"'),
      needsApproval: false,
    }]);

    expect(followed.changes).toStrictEqual([moved]);
    expect(followed.notices).toStrictEqual([]);
  });

  it('writes nothing where there is no package.json', () => {
    const { changes } = typescriptPinsRun(new Map(), [], isRefused);

    expect(changes).toStrictEqual([]);
  });

  it.each(['catalog:', 'catalog:default'])('leaves a pin on %s where that catalog lists no TypeScript', (range) => {
    const world = worldOf({ overrides: { typescript: range } });
    const { changes } = typescriptPinsRun(world, [], isRefused);

    expect(changes).toStrictEqual([]);
  });

  it('leaves a file the run removes to its removal', () => {
    const world = worldOf({}, 'overrides:\n  typescript: 5.9.3\n');
    const removal: Change = {
      kind: 'remove',
      path: SETTINGS,
      needsApproval: false,
    };
    const { changes } = typescriptPinsRun(world, [removal], isRefused);

    expect(changes).toStrictEqual([removal]);
  });

  it('leaves a pin on a catalog of Yarn that is on 6', () => {
    const world = new Map([
      ...worldOf({ resolutions: { typescript: 'catalog:' } }),
      ['.yarnrc.yml', 'catalog:\n  typescript: ~6.0.2\n'],
    ]);
    const { changes } = typescriptPinsRun(world, [], isRefused);

    expect(changes).toStrictEqual([]);
  });

  it.each([
    [
      'on one line',
      'overrides: { knip>typescript: 5.9.3, "typescript": \'^5.9.3\' } # held\n',
      'overrides: { knip>typescript: 5.9.3, "typescript": \'~6.0.3\' } # held\n',
    ],
    [
      'by an alias, whose anchor stays',
      'mine: &ts ^5.9.3\noverrides:\n  typescript: *ts\n  knip>typescript: *ts\n',
      'mine: &ts ^5.9.3\noverrides:\n  typescript: ~6.0.3\n  knip>typescript: *ts\n',
    ],
  ])('moves a pin of the pnpm settings %s', (_, settings, content) => {
    const world = worldOf({}, settings);
    const run = typescriptPinsRun(world, [], isRefused);

    expect(run).toStrictEqual({
      changes: [{
        kind: 'update',
        path: SETTINGS,
        content,
        needsApproval: false,
      }],
      notices: [`${SAID}\n    pnpm-workspace.yaml overrides: ^5.9.3 -> ~6.0.3`],
    });
  });

  it('moves a pin on a named catalog that is on 5, and none on one that is on 6', () => {
    const world = new Map([
      ...worldOf({
        overrides: { typescript: 'catalog:old' },
        resolutions: { typescript: 'catalog:new' },
      }),
      [SETTINGS, 'catalogs:\n  old: { typescript: ~5.9.3 }\n  new: { typescript: ~6.0.2 }\n'],
    ]);
    const { changes } = typescriptPinsRun(world, [], isRefused);

    expect(changes).toStrictEqual([
      manifestChange({
        overrides: { typescript: '~6.0.3' },
        resolutions: { typescript: 'catalog:new' },
      }),
    ]);
  });

  it('leaves a pin the setup takes, and one that follows the project', () => {
    const world = worldOf({
      overrides: { typescript: '$typescript' },
      resolutions: { typescript: '6.0.2' },
    });
    const run = typescriptPinsRun(world, [], isRefused);

    expect(run).toStrictEqual({
      changes: [],
      notices: [],
    });
  });
});
