import {
  describe,
  expect,
  it,
} from 'vitest';

import { writeOf } from './generatedUtils';
import { rootScriptsIn, scriptsIn } from './scriptUtils';

const WRITES = [
  writeOf('package.json', '{ "scripts": { "check": "x" } }', 'demo'),
  writeOf('apps/web/package.json', '{ "scripts": { "build": "y" } }', 'demo'),
  writeOf('apps/bad/package.json', '[]', 'demo'),
];

describe('scriptsIn', () => {
  it.each([
    ['.', { check: 'x' }],
    ['apps/web', { build: 'y' }],
    ['apps/none', {}],
  ])('reads the scripts written in %s', (dir, expected) => {
    const scripts = scriptsIn(WRITES, dir);

    expect(scripts).toEqual(expected);
  });

  it('reads the root\'s scripts', () => {
    const scripts = rootScriptsIn(WRITES);

    expect(scripts).toEqual({ check: 'x' });
  });

  it('refuses a package.json that is no object', () => {
    const reading = (): void => {
      scriptsIn(WRITES, 'apps/bad');
    };

    expect(reading).toThrow('apps/bad/package.json is not an object');
  });
});
