import {
  describe,
  expect,
  it,
} from 'vitest';

import { markedBlockMerge } from './markedBlockMerge';

const BEGIN = '<!-- linteljs:begin -->';
const END = '<!-- linteljs:end -->';
const OLD = `${BEGIN}\nold\n${END}`;
const NEW = `${BEGIN}\nnew $& line\n${END}`;
const TREE = `${NEW}\n`;

describe('markedBlockMerge', () => {
  it.each([
    [
      'an empty file',
      '',
      TREE,
    ],
    [
      'a file with no markers',
      '# Mine\n',
      `# Mine\n\n${TREE}`,
    ],
    [
      'a file with no final newline',
      '# Mine',
      `# Mine\n\n${TREE}`,
    ],
    [
      'a file that ends in blank lines',
      '# Mine\n\n\n',
      `# Mine\n\n\n\n${TREE}`,
    ],
    [
      'a file that names a marker in a sentence',
      `See \`${BEGIN}\` here\n`,
      `See \`${BEGIN}\` here\n\n${TREE}`,
    ],
    [
      'a file with a line that ends in a marker',
      `See ${BEGIN}\n`,
      `See ${BEGIN}\n\n${TREE}`,
    ],
  ])('appends the block to %s', (_name, world, expected) => {
    const merged = markedBlockMerge(world, TREE, 'AGENTS.md');

    expect(merged).toBe(expected);
  });

  it.each([
    [
      'at the top',
      `${OLD}\n`,
      TREE,
    ],
    [
      'between two texts',
      `# Mine\n\n${OLD}\n\nafter  \n`,
      `# Mine\n\n${NEW}\n\nafter  \n`,
    ],
    [
      'at the very end, with no final newline',
      `# Mine\n${OLD}`,
      `# Mine\n${NEW}`,
    ],
    [
      'under markers with trailing spaces',
      `${BEGIN}  \nold\n${END}\t\nafter\n`,
      `${NEW}\nafter\n`,
    ],
  ])('replaces the block %s and nothing else', (_name, world, expected) => {
    const merged = markedBlockMerge(world, TREE, 'AGENTS.md');

    expect(merged).toBe(expected);
  });

  it('leaves a file that holds the block already as it is', () => {
    const world = `# Mine\n\n${NEW}\n\nafter\n`;
    const merged = markedBlockMerge(world, TREE, 'AGENTS.md');

    expect(merged).toBe(world);
  });

  it('writes a replaced block in the line endings of a CRLF file', () => {
    const merged = markedBlockMerge(`# Mine\r\n\r\n${BEGIN}\r\nold\r\n${END}\r\nafter\r\n`, TREE, 'AGENTS.md');

    expect(merged).toBe(`# Mine\r\n\r\n${BEGIN}\r\nnew $& line\r\n${END}\r\nafter\r\n`);
  });

  it('writes an appended block in the line endings of a CRLF file', () => {
    const merged = markedBlockMerge('# Mine\r\n', TREE, 'AGENTS.md');

    expect(merged).toBe(`# Mine\r\n\r\n${BEGIN}\r\nnew $& line\r\n${END}\r\n`);
  });

  it.each([
    ['no end', `# Mine\n${BEGIN}\nold\n`],
    ['no begin', `old\n${END}\n`],
    ['the two reversed', `${END}\nold\n${BEGIN}\n`],
    ['a second begin', `${BEGIN}\n${OLD}\n`],
    ['a second end', `${OLD}\n${END}\n`],
  ])('refuses a file with %s', (_name, world) => {
    expect(() => {
      return markedBlockMerge(world, TREE, 'AGENTS.md');
    }).toThrow(new TypeError(`AGENTS.md must hold one ${BEGIN} line before one ${END} line`));
  });
});
