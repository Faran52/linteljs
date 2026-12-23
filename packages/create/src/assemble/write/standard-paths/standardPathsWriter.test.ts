import {
  describe,
  expect,
  it,
} from 'vitest';

import { standardPathsWriter } from './standardPathsWriter';

const FIRST = "export const PATHS = [\n  {\n    path: 'eslint.config.ts',\n    holds: 'standardEslint',\n  },\n";
const SKILLS = "  {\n    path: 'plugins/linteljs/skills/linteljs/',\n    holds: 'standardSkills',\n  },\n";
const LAST = "  {\n    path: '.husky/',\n    holds: 'standardHusky',\n  },\n] as const;\n";

describe('standardPathsWriter', () => {
  it('leaves the list as it is with an agent', () => {
    const text = `${FIRST}${SKILLS}${LAST}`;
    const written = standardPathsWriter(text, ['codex']);

    expect(written).toBe(text);
  });

  it('drops the plugin folder\'s entry with no agent, and nothing else', () => {
    const written = standardPathsWriter(`${FIRST}${SKILLS}${LAST}`, []);

    expect(written).toBe(`${FIRST}${LAST}`);
  });

  it('throws when the list has lost the entry', () => {
    const write = (): string => {
      return standardPathsWriter(`${FIRST}${LAST}`, []);
    };

    expect(write).toThrow('standard.ts no longer lists plugins/linteljs/skills/linteljs/ as written');
  });
});
