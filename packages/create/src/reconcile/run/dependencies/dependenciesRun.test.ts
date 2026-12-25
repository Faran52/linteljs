import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  describe,
  expect,
  it,
} from 'vitest';

import { VERSIONS } from '@assemble/build/tree/constants';
import { type Share } from '@assemble/utils/shareUtils';

import { type DependencyMoves } from '../../types';
import { catalogEntriesIn } from '../../utils/catalogUtils';
import { jsonObjectOf, objectAt } from '../../utils/jsonUtils';

import { ESLINT_CONFIG_PEERS } from './constants';
import { dependenciesRun } from './dependenciesRun';

const PLANNED: Share = {
  dependencies: { react: '^19.0.0' },
  devDependencies: {
    '@linteljs/eslint-config': '^2.0.0',
    'eslint': '^10.4.0',
    'jiti': '^2.7.0',
    'vitest': '^5.0.0',
  },
};

const movesOf = (current: Share, planned = PLANNED): DependencyMoves => {
  const plannedText = JSON.stringify(planned);
  const currentText = JSON.stringify(current);

  return dependenciesRun(plannedText, currentText, 'package.json', []);
};

describe('dependenciesRun', () => {
  it('finds linteljs\'s own packages and the lint peers behind, and no other dependency', () => {
    const moves = movesOf({
      dependencies: { react: '^18.0.0' },
      devDependencies: {
        '@linteljs/eslint-config': '^1.5.0',
        'eslint': '^9.0.0',
        'jiti': '~2.6.9',
        'vitest': '^4.0.0',
      },
    });

    expect(moves).toStrictEqual({
      upgrades: [{
        name: '@linteljs/eslint-config',
        from: '^1.5.0',
        to: '^2.0.0',
      }],
      peers: [
        {
          name: 'eslint',
          from: '^9.0.0',
          to: '^10.4.0',
        },
        {
          name: 'jiti',
          from: '~2.6.9',
          to: '^2.7.0',
        },
      ],
    });
  });

  it('finds what the project lacks, with no range to move from', () => {
    const moves = movesOf({});

    expect(moves).toStrictEqual({
      upgrades: [{
        name: '@linteljs/eslint-config',
        to: '^2.0.0',
      }],
      peers: [
        {
          name: 'eslint',
          to: '^10.4.0',
        },
        {
          name: 'jiti',
          to: '^2.7.0',
        },
      ],
    });
  });

  it('finds nothing where each is current or newer, in either field', () => {
    const moves = movesOf({
      dependencies: { '@linteljs/eslint-config': '^2.0.0' },
      devDependencies: {
        eslint: '>=11',
        jiti: '2.7.0',
      },
    });

    expect(moves).toStrictEqual({
      upgrades: [],
      peers: [],
    });
  });

  it('moves a package in both fields from each range it is behind at, once where they are one', () => {
    const moves = movesOf({
      dependencies: {
        '@linteljs/eslint-config': '^1.5.0',
        'eslint': '^10.4.0',
        'jiti': '^2.6.0',
      },
      devDependencies: {
        '@linteljs/eslint-config': '^1.4.0',
        'eslint': '^9.0.0',
        'jiti': '^2.6.0',
      },
    });

    expect(moves).toStrictEqual({
      upgrades: [
        {
          name: '@linteljs/eslint-config',
          from: '^1.5.0',
          to: '^2.0.0',
        },
        {
          name: '@linteljs/eslint-config',
          from: '^1.4.0',
          to: '^2.0.0',
        },
      ],
      peers: [
        {
          name: 'eslint',
          from: '^9.0.0',
          to: '^10.4.0',
        },
        {
          name: 'jiti',
          from: '^2.6.0',
          to: '^2.7.0',
        },
      ],
    });
  });

  it.each([
    'workspace:*',
    'catalog:',
    'workspace:^1.0.0',
    'file:../packs/linteljs-eslint-config-1.0.0.tgz',
    'https://example.com/1.0.0.tgz',
    'latest',
    '*',
  ])('never moves %s, which is no version', (range) => {
    const { upgrades } = movesOf({ devDependencies: { '@linteljs/eslint-config': range } });

    expect(upgrades).toStrictEqual([]);
  });

  it('names the version behind a planned catalog: range', () => {
    const { peers } = movesOf({}, { devDependencies: { eslint: 'catalog:' } });

    expect(peers).toStrictEqual([{
      name: 'eslint',
      to: VERSIONS['eslint'],
    }]);
  });

  it('leaves a range a catalog holds, and no other', () => {
    const planned = JSON.stringify({ devDependencies: { typescript: '~6.0.3' } });
    const current = JSON.stringify({ devDependencies: { typescript: 'catalog:old' } });
    const catalogs = catalogEntriesIn('catalogs:\n  old:\n    typescript: ~5.9.3\n', '.yarnrc.yml');
    const held = dependenciesRun(planned, current, 'package.json', catalogs);
    const lacking = dependenciesRun(planned, current, 'package.json', []);

    expect(held.peers).toStrictEqual([]);

    expect(lacking.peers).toStrictEqual([{
      name: 'typescript',
      from: 'catalog:old',
      to: '~6.0.3',
    }]);
  });

  it('names the manifest it cannot read', () => {
    const run = (): DependencyMoves => {
      return dependenciesRun('{}', '// mine\n{}', 'apps/web/package.json', []);
    };

    expect(run).toThrow('apps/web/package.json must be plain JSON');
  });
});

describe('ESLINT_CONFIG_PEERS', () => {
  it('names exactly the peers @linteljs/eslint-config declares', () => {
    const path = join(import.meta.dirname, '../../../../../eslint-config/package.json');
    const text = readFileSync(path, 'utf8');
    const manifest = jsonObjectOf(text, path);
    const peers = objectAt(manifest, 'peerDependencies', path);
    const declared = Object.keys(peers)
      .toSorted((left, right) => {
        return left.localeCompare(right, 'en');
      });

    expect(ESLINT_CONFIG_PEERS).toEqual(declared);
  });
});
