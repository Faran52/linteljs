import { expect, it } from 'vitest';

import { type RangeMove } from '../../types';

import { rangesMerge } from './rangesMerge';

const MOVES: RangeMove[] = [
  {
    name: '@linteljs/eslint-config',
    from: '^1.0.0',
    to: '^2.0.0',
  },
  {
    name: 'jiti',
    to: '^2.7.0',
  },
];

const mergedOf = (manifest: object, indent: number | string = 2): string => {
  const text = `${JSON.stringify(manifest, null, indent)}\n`;

  return rangesMerge(text, MOVES, 'package.json');
};

it('moves a range in the field that holds it and adds an absent one to devDependencies, in order', () => {
  const merged = mergedOf({
    name: 'app',
    dependencies: {
      '@linteljs/eslint-config': '^1.0.0',
      'react': '^19.0.0',
    },
    scripts: { mine: 'echo mine' },
    devDependencies: {
      eslint: '^10.0.0',
      vite: '^8.0.0',
    },
  });

  expect(merged).toBe(`{
  "name": "app",
  "dependencies": {
    "@linteljs/eslint-config": "^2.0.0",
    "react": "^19.0.0"
  },
  "scripts": {
    "mine": "echo mine"
  },
  "devDependencies": {
    "eslint": "^10.0.0",
    "jiti": "^2.7.0",
    "vite": "^8.0.0"
  }
}
`);
});

it('adds devDependencies to a manifest with none, after its last name', () => {
  const merged = mergedOf({ name: 'app' });

  expect(merged).toBe(`{
  "name": "app",
  "devDependencies": {
    "@linteljs/eslint-config": "^2.0.0",
    "jiti": "^2.7.0"
  }
}
`);
});

it.each([['four spaces', 4], ['a tab', '\t']])('keeps an indent of %s', (_, indent) => {
  const merged = mergedOf({ devDependencies: { '@linteljs/eslint-config': '^1.0.0' } }, indent);
  const expected = JSON.stringify({
    devDependencies: {
      '@linteljs/eslint-config': '^2.0.0',
      'jiti': '^2.7.0',
    },
  }, null, indent);

  expect(merged).toBe(`${expected}\n`);
});

it.each(['{}', '{ }'])('indents by two spaces a manifest on one line: %s', (text) => {
  const merged = rangesMerge(text, MOVES.slice(1), 'package.json');

  expect(merged).toBe('{\n  "devDependencies": {\n    "jiti": "^2.7.0"\n  }\n}\n');
});
