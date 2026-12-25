import { expect, it } from 'vitest';

import {
  isQuotedWhole,
  scriptRewrite,
  unchangedOf,
} from './commandUtils';

const isMake = (command: string): boolean => {
  return command.includes('make');
};

it.each([
  [
    'make && vite',
    'ran&& vite',
    false,
  ],
  [
    'echo "a" | make',
    'echo "a" |ran',
    false,
  ],
  [
    'vite',
    'vite',
    false,
  ],
  [
    'echo "a && make" && b',
    'echo "a && make" && b',
    true,
  ],
  [
    'cd a && make',
    'cd a && make',
    true,
  ],
  [
    'a && cd b && make',
    'a && cd b && make',
    true,
  ],
  [
    'make && cd a',
    'ran&& cd a',
    false,
  ],
])('rewrites %s to %s', (script, text, isLeft) => {
  const rewrite = scriptRewrite(script, isMake, () => {
    return unchangedOf('ran');
  });

  expect(rewrite).toStrictEqual({
    text,
    isLeft,
  });
});

it.each([
  ['echo "a" \'b\' && c', true],
  ['echo "all of it" && c', true],
  ["echo 'all of it' && c", true],
  ['echo "a && b"', false],
])('says whether %s keeps its quotes in one command', (script, expected) => {
  const isWhole = isQuotedWhole(script);

  expect(isWhole).toBe(expected);
});
