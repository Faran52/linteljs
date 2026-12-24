import {
  describe,
  expect,
  it,
} from 'vitest';

import { markedBlockMerge } from '../../merge/marked-block/markedBlockMerge';

import { markedBlockStrip } from './markedBlockStrip';

const PATH = 'AGENTS.md';

const BLOCK = '<!-- linteljs:begin -->\nours\n<!-- linteljs:end -->';

const CRLF_BLOCK = BLOCK.replaceAll('\n', '\r\n');

describe('markedBlockStrip', () => {
  it.each([
    BLOCK,
    `${BLOCK}\n`,
    `\n${BLOCK}\n\n`,
  ])('answers null for a file that holds the block alone: %j', (world) => {
    const stripped = markedBlockStrip(world, PATH);

    expect(stripped).toBeNull();
  });

  it.each([
    [
      'between two texts',
      `# Mine\n\n${BLOCK}\n\nafter  \n`,
      '# Mine\n\nafter  \n',
    ],
    [
      'right under the last of two texts',
      `# Mine\n\nmore\n${BLOCK}\nafter\n`,
      '# Mine\n\nmore\nafter\n',
    ],
    [
      'right under a text',
      `# Mine\n${BLOCK}\nafter\n`,
      '# Mine\nafter\n',
    ],
    [
      'above a text',
      `${BLOCK}\nafter\n`,
      'after\n',
    ],
    [
      'in a CRLF file',
      `# Mine\r\n\r\n${CRLF_BLOCK}\r\n\r\nafter\r\n`,
      '# Mine\r\n\r\nafter\r\n',
    ],
  ])('takes out a block %s', (_name, world, expected) => {
    const stripped = markedBlockStrip(world, PATH);

    expect(stripped).toBe(expected);
  });

  it.each([
    '# Mine\n',
    '# Mine\n\n\n',
    '# Mine\r\n',
  ])('gives back the bytes of %j after a merge', (own) => {
    const merged = markedBlockMerge(own, `${BLOCK}\n`, PATH);
    const stripped = markedBlockStrip(merged, PATH);

    expect(stripped).toBe(own);
  });

  it('keeps a file with no block as it is', () => {
    const stripped = markedBlockStrip('# Mine\n\n', PATH);

    expect(stripped).toBe('# Mine\n\n');
  });
});
