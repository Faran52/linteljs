import {
  describe,
  expect,
  it,
} from 'vitest';

import { shellLineOf } from './shellLineUtils';

describe('shellLineOf', () => {
  it('joins the words of a command', () => {
    const actual = shellLineOf([
      'pnpm',
      'run',
      'lint:css:fix',
    ]);
    expect(actual).toBe('pnpm run lint:css:fix');
  });

  it.each([
    'my project',
    '%PATH%',
    '$HOME',
    'a&b',
    '"a"',
    'a;b',
    'C:\\app',
    'a=b',
    '^a',
    '',
  ])('refuses %j, which a shell may read as more than a word', (word) => {
    const joined = (): string => {
      return shellLineOf([
        'npm',
        'run',
        word,
      ]);
    };

    expect(joined).toThrow(`${JSON.stringify(word)} cannot go through a shell`);
  });
});
