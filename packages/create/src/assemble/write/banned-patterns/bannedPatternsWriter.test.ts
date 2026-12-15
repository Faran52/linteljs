import {
  describe,
  expect,
  it,
} from 'vitest';

import { bannedPatternsWriter } from './bannedPatternsWriter';

const CHECKER = "const ROOT = 'src';\nconst TYPE_SAFETY: TypeSafety = 'strict';\nconst LAST = 1;\n";

describe('bannedPatternsWriter', () => {
  it.each(['strict', undefined])('leaves the checker as it is for %s', (typeSafety) => {
    const text = bannedPatternsWriter(CHECKER, typeSafety);

    expect(text).toBe(CHECKER);
  });

  it('sets the floor\'s line for relaxed, and nothing else', () => {
    const text = bannedPatternsWriter(CHECKER, 'relaxed');

    expect(text).toBe("const ROOT = 'src';\nconst TYPE_SAFETY: TypeSafety = 'relaxed';\nconst LAST = 1;\n");
  });

  it('throws when the checker has lost the floor\'s line', () => {
    const write = (): string => {
      return bannedPatternsWriter("const FLOOR = 'strict';\n", 'relaxed');
    };

    expect(write).toThrow(
      "checkBannedPatterns.ts no longer contains the anchor: const TYPE_SAFETY: TypeSafety = 'strict';",
    );
  });
});
