import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  hooksMerge,
  hooksStrip,
  isOurs,
} from './hookUtils';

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
    }).toThrow(new TypeError('before in a.json must hold a list'));
  });
});

describe('hooksStrip', () => {
  it('takes ours out and keeps the rest of the settings in place', () => {
    const stripped = hooksStrip({
      hooks: { before: [OLD, OWN] },
      ui: 'dark',
    }, 'a.json');
    const text = JSON.stringify(stripped);

    expect(text).toBe('{"hooks":{"before":[{"command":"node own.ts"}]},"ui":"dark"}');
  });

  it('drops hooks that held ours alone', () => {
    const stripped = hooksStrip({
      hooks: { before: [OLD] },
      ui: 'dark',
    }, 'a.json');

    expect(stripped).toStrictEqual({ ui: 'dark' });
  });

  it.each([
    [{ hooks: {} }],
    [{ hooks: { before: [OWN] } }],
    [{}],
  ])('answers %j itself, which holds none of ours', (settings) => {
    const stripped = hooksStrip(settings, 'a.json');

    expect(stripped).toBe(settings);
  });

  it('refuses hooks that are no object, naming the file', () => {
    expect(() => {
      return hooksStrip({ hooks: [] }, 'a.json');
    }).toThrow(new TypeError('hooks in a.json must hold an object'));
  });
});

describe('isOurs', () => {
  it.each([
    [OLD, true],
    [OWN, false],
    [undefined, false],
    [{ command: 1 }, false],
  ])('answers for %j: %s', (hook, expected) => {
    const answer = isOurs(hook);

    expect(answer).toBe(expected);
  });
});
