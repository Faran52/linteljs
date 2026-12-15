import {
  describe,
  expect,
  it,
} from 'vitest';

import { hooksMerge } from './hookUtils';

const OLD = { command: 'node plugins/linteljs/hooks/oldHook.ts' };

const OURS = { command: 'node plugins/linteljs/hooks/newHook.ts' };

const OWN = { command: 'node own.ts' };

describe('hooksMerge', () => {
  it('replaces an older entry of ours, after the entries of the project', () => {
    const merged = hooksMerge({ before: [OLD, OWN] }, { before: [OURS] }, 'a.json');

    expect(merged).toStrictEqual({ before: [OWN, OURS] });
  });

  it('adds an event the project lacks', () => {
    const merged = hooksMerge({ stop: [OWN] }, { before: [OURS] }, 'a.json');

    expect(merged).toStrictEqual({
      stop: [OWN],
      before: [OURS],
    });
  });

  it('drops an event that held only ours, and keeps one the project left empty', () => {
    const merged = hooksMerge({
      after: [OLD],
      stop: [],
    }, {}, 'a.json');

    expect(merged).toStrictEqual({ stop: [] });
  });

  it('takes ours out of a group, and the group with it where nothing else is left', () => {
    const merged = hooksMerge({
      before: [
        {
          matcher: 'mixed',
          hooks: [OLD, OWN],
        },
        {
          matcher: 'ours',
          hooks: [OLD],
        },
        {
          matcher: 'own',
          hooks: [],
        },
      ],
    }, {}, 'a.json');

    expect(merged).toStrictEqual({
      before: [
        {
          matcher: 'mixed',
          hooks: [OWN],
        },
        {
          matcher: 'own',
          hooks: [],
        },
      ],
    });
  });

  it('keeps every entry it cannot read', () => {
    const theirs = {
      before: [
        'text',
        null,
        { command: 1 },
        { hooks: 'text' },
        { matcher: 'x' },
      ],
      enabled: true,
    };
    const merged = hooksMerge(theirs, {}, 'a.json');

    expect(merged).toStrictEqual(theirs);
  });

  it('refuses an event of ours that holds no list', () => {
    expect(() => {
      return hooksMerge({ before: {} }, { before: [OURS] }, 'a.json');
    }).toThrow(new TypeError('hooks.before in a.json must hold a list'));
  });
});
