import {
  describe,
  expect,
  it,
} from 'vitest';

import { blockIn } from './blockUtils';

const BEGIN = '<!-- linteljs:begin -->';

const END = '<!-- linteljs:end -->';

const BLOCK = `${BEGIN}\nold\n${END}`;

describe('blockIn', () => {
  it('answers where the block stands, from its first marker to the end of its last', () => {
    const block = blockIn(`# Mine\n${BLOCK}\nafter\n`, 'AGENTS.md');

    expect(block).toStrictEqual({
      start: 7,
      end: 7 + BLOCK.length,
    });
  });

  it('answers null with neither marker on a line of its own', () => {
    const block = blockIn(`See ${BEGIN}\n${END} there\n`, 'AGENTS.md');

    expect(block).toBeNull();
  });

  it.each([
    ['no end', `# Mine\n${BEGIN}\nold\n`],
    ['no begin', `old\n${END}\n`],
    ['the two reversed', `${END}\nold\n${BEGIN}\n`],
    ['a second begin', `${BEGIN}\n${BLOCK}\n`],
    ['a second end', `${BLOCK}\n${END}\n`],
  ])('refuses a text with %s, naming the file', (_name, text) => {
    expect(() => {
      return blockIn(text, 'apps/web/AGENTS.md');
    }).toThrow(new TypeError(`apps/web/AGENTS.md must hold one ${BEGIN} line before one ${END} line`));
  });
});
