import { expect, it } from 'vitest';

import { type TreeWrite } from '../../../verify/constants';
import { type LintConfig, type WrittenChange } from '../../types';

import { lintConfigRun } from './lintConfigRun';

const PLANNED: TreeWrite = {
  path: 'apps/web/eslint.config.ts',
  content: 'planned\n',
  source: 'assemble/write/eslint-config',
};

const foundOf = (extension: string, text: string): LintConfig => {
  const config: LintConfig = {
    path: `apps/web/eslint.config.${extension}`,
    text,
  };

  return config;
};

const conflictOf = (extension: string): WrittenChange => {
  const conflict: WrittenChange = {
    kind: 'conflict',
    path: PLANNED.path,
    content: PLANNED.content,
    needsApproval: true,
    replaces: `apps/web/eslint.config.${extension}`,
  };

  return conflict;
};

it('creates the config of a project with none', () => {
  const changes = lintConfigRun(PLANNED, []);

  expect(changes).toStrictEqual([{
    kind: 'create',
    path: PLANNED.path,
    content: PLANNED.content,
    needsApproval: false,
  }]);
});

it('changes nothing where the config ESLint loads is the planned one', () => {
  const changes = lintConfigRun(PLANNED, [foundOf('ts', 'planned\n'), foundOf('mts', 'mine\n')]);

  expect(changes).toStrictEqual([]);
});

it.each<[string, LintConfig[], string[]]>([
  [
    'an edited config',
    [foundOf('ts', 'mine\n')],
    ['ts'],
  ],
  [
    'another spelling of the planned text',
    [foundOf('js', 'planned\n')],
    ['js'],
  ],
  [
    'the spelling loaded before the planned config, which stays',
    [foundOf('js', 'mine\n'), foundOf('ts', 'planned\n')],
    ['js'],
  ],
  [
    'every other spelling, the one at the planned path first',
    [
      foundOf('js', 'mine\n'),
      foundOf('mjs', 'mine\n'),
      foundOf('ts', 'mine\n'),
    ],
    [
      'ts',
      'js',
      'mjs',
    ],
  ],
])('moves aside %s', (_, found, moved) => {
  const changes = lintConfigRun(PLANNED, found);
  const expected = moved.map(conflictOf);

  expect(changes).toStrictEqual(expected);
});
