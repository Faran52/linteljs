import { expect, it } from 'vitest';

import { type Change, type World } from '../types';

import { contentAfter } from './worldUtils';

const PATH = 'package.json';

const WORLD: World = new Map([[PATH, 'theirs']]);

const REMOVED: Change = {
  kind: 'remove',
  path: PATH,
  needsApproval: false,
};

const writing = (path: string): Change => {
  const change: Change = {
    kind: 'update',
    path,
    content: 'ours',
    needsApproval: false,
  };

  return change;
};

it('reads what a run writes at the path, and else what the project has', () => {
  const written = contentAfter(WORLD, [REMOVED, writing(PATH)], PATH);
  const kept = contentAfter(WORLD, [writing('other.json')], PATH);
  const absent = contentAfter(new Map(), [], PATH);

  expect(written).toBe('ours');
  expect(kept).toBe('theirs');
  expect(absent).toBe('');
});
