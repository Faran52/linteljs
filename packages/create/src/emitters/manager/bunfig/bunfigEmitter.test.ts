import {
  describe,
  expect,
  it,
} from 'vitest';

import { DEFAULT_ANSWERS } from '@answers';

import { bunfigEmitter } from './bunfigEmitter';

import type { PackageManager } from '@config/types';

describe('bunfigEmitter', () => {
  it('holds a bun release two days back, the linteljs packages exempt', () => {
    const artifacts = bunfigEmitter({
      ...DEFAULT_ANSWERS,
      packageManager: 'bun',
    });

    const expected = [{
      stage: 'package',
      target: 'bunfig.toml',
      content: {
        text: '[install]\nminimumReleaseAge = 172800\n'
          + 'minimumReleaseAgeExcludes = ["@linteljs/eslint-config", "@linteljs/eslint-plugin"]\n',
      },
    }];
    expect(artifacts).toEqual(expected);
  });

  it('exempts the early release a nuxt project installs', () => {
    const [artifact] = bunfigEmitter({
      ...DEFAULT_ANSWERS,
      target: 'nuxt',
      packageManager: 'bun',
    });

    const text = artifact !== undefined && 'text' in artifact.content ? artifact.content.text : '';

    expect(text).toContain(
      'minimumReleaseAgeExcludes = ["@linteljs/eslint-config", "@linteljs/eslint-plugin", "@nuxt/test-utils@4.5.0"]\n',
    );
  });

  it.each<PackageManager>([
    'pnpm',
    'npm',
    'yarn',
  ])('writes nothing for %s', (packageManager) => {
    const artifacts = bunfigEmitter({
      ...DEFAULT_ANSWERS,
      packageManager,
    });

    expect(artifacts).toEqual([]);
  });
});
