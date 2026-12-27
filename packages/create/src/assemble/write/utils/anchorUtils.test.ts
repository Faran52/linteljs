import {
  describe,
  expect,
  it,
} from 'vitest';

import { anchoredReplace } from './anchorUtils';

describe('anchoredReplace', () => {
  it('replaces the first anchor', () => {
    const text = anchoredReplace('port 1, port 1', 'a.ts', 'port 1', 'port 2');

    expect(text).toBe('port 2, port 1');
  });

  it('throws on a missing anchor, naming the file and the anchor trimmed', () => {
    const replace = (): string => {
      return anchoredReplace('text', 'a.ts', "  'anchor',\n", '');
    };

    expect(replace).toThrow(/^a\.ts no longer contains the anchor: 'anchor',$/u);
  });
});
