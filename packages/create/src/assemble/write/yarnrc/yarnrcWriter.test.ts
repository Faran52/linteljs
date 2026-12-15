import { expect, it } from 'vitest';

import {
  AGE_GATE,
  HEAD,
  PEER_EXTENSIONS,
} from './constants';
import { yarnrcWriter } from './yarnrcWriter';

const extensionOf = (name: string): string => {
  const extension = PEER_EXTENSIONS[name];

  if (extension === undefined) {
    throw new Error(`${name} has no extension`);
  }

  return extension;
};

it('writes the head and no age gate below the floor yarn first reads it at', () => {
  const text = yarnrcWriter([], '4.10.0');

  expect(text).toBe(`${HEAD}packageExtensions:\n`);
});

it('writes the age gate from the floor up', () => {
  const atFloor = yarnrcWriter([], '4.10.1');
  const above = yarnrcWriter([], '4.12.0');
  const expected = `${HEAD}${AGE_GATE}packageExtensions:\n`;

  expect(atFloor).toBe(expected);
  expect(above).toBe(expected);
});

it('extends each installed package once across every share, in install order, skipping the rest', () => {
  const text = yarnrcWriter([
    {
      dependencies: ['react'],
      devDependencies: ['@next/eslint-plugin-next', '@commitlint/cli'],
    },
    { devDependencies: ['@commitlint/cli', 'eslint'] },
  ], '4.0.0');

  const next = extensionOf('@next/eslint-plugin-next');
  const commitlint = extensionOf('@commitlint/cli');

  expect(text).toBe(`${HEAD}packageExtensions:\n${next}${commitlint}`);
});
