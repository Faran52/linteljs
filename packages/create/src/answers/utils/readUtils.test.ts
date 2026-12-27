import questions from '../../../templates/common/questions.json' with { type: 'json' };

import {
  isAnswerKey,
  isOptional,
  isQuestionData,
  isQuestionList,
  questionOf,
  readAnswer,
  readValue,
  refuseDuplicates,
  unaskedValueOf,
} from './readUtils';

describe('readAnswer', () => {
  it('reads a choice', () => {
    const answer = readAnswer('testing', 'jest');
    expect(answer).toBe('jest');

    expect(() => {
      return readAnswer('testing', 'mocha');
    }).toThrow(new Error('testing must be one of: vitest, jest, not "mocha"'));

    expect(() => {
      return readAnswer('testing', undefined);
    }).toThrow(new Error('testing must be one of: vitest, jest'));

    expect(() => {
      return readAnswer('hostedFramework', 'foo');
    }).toThrow(new Error('hostedFramework must be one of: react, vue, svelte, solid, none, not "foo"'));
  });

  it('reads an optional choice, absent as undefined', () => {
    const answer = readAnswer('mocking', 'msw');
    expect(answer).toBe('msw');
    const missing = readAnswer('mocking', undefined);
    expect(missing).toBeUndefined();

    expect(() => {
      return readAnswer('mocking', 'nock');
    }).toThrow('mocking must be one of: msw, local');
  });

  it('reads none as absent where the question has its own none', () => {
    const none = readAnswer('e2e', 'none');
    const chosen = readAnswer('e2e', 'playwright');

    expect(none).toBeUndefined();
    expect(chosen).toBe('playwright');
  });

  it('refuses none where the question has none of its own', () => {
    expect(() => {
      return readAnswer('store', 'none');
    }).toThrow(/^store must be one of: /u);
  });

  it('reads a multi', () => {
    const answer = readAnswer('agents', ['codex', 'cursor']);
    const expected = ['codex', 'cursor'];
    expect(answer).toEqual(expected);

    expect(() => {
      return readAnswer('agents', ['gemini']);
    }).toThrow(new Error(
      'agents must be one of: claude-code, codex, copilot, cursor, gemini-cli, antigravity, not "gemini"',
    ));

    expect(() => {
      return readAnswer('agents', 'codex');
    }).toThrow('agents must be an array');

    expect(() => {
      return readAnswer('agents', ['codex', 'codex']);
    }).toThrow('agents must not contain duplicate values');
  });

  it('reads an optional multi', () => {
    const answer = readAnswer('surfaces', ['popup']);
    const expected = ['popup'];
    expect(answer).toEqual(expected);
    const missing = readAnswer('surfaces', undefined);
    expect(missing).toBeUndefined();

    expect(() => {
      return readAnswer('surfaces', ['sidebar']);
    }).toThrow('surfaces must be one of: popup, background, devtools-panel');

    expect(() => {
      return readAnswer('browsers', []);
    }).toThrow('browsers must contain at least 1 value');

    const fewest = readAnswer('browsers', ['chrome']);
    expect(fewest).toEqual(['chrome']);
  });

  it('reads a text', () => {
    const answer = readAnswer('packageManagerVersion', '12.5.1');
    expect(answer).toBe('12.5.1');

    expect(() => {
      return readAnswer('packageManagerVersion', undefined);
    }).toThrow('packageManagerVersion must be a string');

    expect(() => {
      return readAnswer('packageManagerVersion', 12);
    }).toThrow('packageManagerVersion must be a string');

    expect(() => {
      return readAnswer('nodeVersion', 26);
    }).toThrow('nodeVersion must be a string');
  });

  it('accepts three version fields and names the pattern a bare major fails', () => {
    const answer = readAnswer('nodeVersion', '26.1.0');
    expect(answer).toBe('26.1.0');

    expect(() => {
      return readAnswer('nodeVersion', '26');
    }).toThrow(String.raw`nodeVersion must match ^\d+\.\d+\.\d+`);
  });
});

describe('readAnswer, on the wrong shape', () => {
  it('refuses a value wrapped in an array where one value belongs', () => {
    expect(() => {
      return readAnswer('testing', ['vitest']);
    }).toThrow('testing must be one of: vitest, jest');

    expect(() => {
      return readAnswer('agents', [['codex']]);
    }).toThrow('agents must be one of: claude-code, codex, copilot, cursor');

    expect(() => {
      return readAnswer('packageManagerVersion', ['12.5.1']);
    }).toThrow('packageManagerVersion must be a string');
  });

  it('reads a pattern with unicode semantics, as the JSON schema does', () => {
    const answer = readValue({
      kind: 'text',
      key: 'nodeVersion',
      pattern: '^.$',
    }, '\u{1F600}');
    expect(answer).toBe('\u{1F600}');
  });
});

describe('questionOf', () => {
  it('finds a question by its key and refuses a key no question has', () => {
    const { key } = questionOf('styling');
    expect(key).toBe('styling');

    expect(() => {
      return questionOf('colour');
    }).toThrow('colour is not an answer');
  });
});

describe('isAnswerKey', () => {
  it('admits a question key and nothing else', () => {
    const known = isAnswerKey('store');
    const unknown = isAnswerKey('colour');

    expect([known, unknown]).toEqual([true, false]);
  });
});

const CHOICE = {
  key: 'router',
  kind: 'choice',
  default: 'single-page',
  values: { 'single-page': { label: 'Single page', requires: { target: 'vite-react' } } },
};

const MULTI = {
  key: 'languages',
  kind: 'multi',
  default: [],
  minimum: 0,
  values: { en: { label: 'English' } },
};

describe('isQuestionList', () => {
  it('accepts the shipped questions.json', () => {
    const fits = isQuestionList(questions);

    expect(fits).toBe(true);
  });

  it('refuses a list holding a question that does not fit, and a non-list', () => {
    const lists = [[CHOICE, { ...CHOICE, kind: 'slider' }], CHOICE]
      .map((list) => {
        return isQuestionList(list);
      });

    expect(lists).toEqual([false, false]);
  });
});

describe('isQuestionData', () => {
  it('accepts a choice, a multi and a text question', () => {
    const fits = [
      CHOICE,
      MULTI,
      {
        key: 'nodeVersion',
        kind: 'text',
        pattern: '^\\d+$',
        description: 'Node',
      },
    ]
      .map((question) => {
        return isQuestionData(question);
      });

    expect(fits).toEqual([
      true,
      true,
      true,
    ]);
  });

  it.each([
    ['not an object', 'router'],
    ['null', null],
    ['no key', { ...CHOICE, key: undefined }],
    ['a key no question has', { ...CHOICE, key: 'colour' }],
    ['a description that is no string', { ...CHOICE, description: 1 }],
    ['no kind', { key: 'router' }],
    ['a kind no question has', { ...CHOICE, kind: 'slider' }],
    ['a text without a pattern', { key: 'nodeVersion', kind: 'text' }],
    ['values that are no object', { ...CHOICE, values: [] }],
    ['a value that is null', { ...CHOICE, values: { a: null } }],
    ['a value whose label is no string', { ...CHOICE, values: { a: { label: 1 } } }],
    ['one value of two without a label', { ...CHOICE, values: { a: { label: 'A' }, b: {} } }],
    ['a value without a label', { ...CHOICE, values: { a: {} } }],
    ['a requires naming no question', { ...CHOICE, values: { a: { label: 'A', requires: { colour: 'red' } } } }],
    ['a requires naming one question of two', {
      ...CHOICE,
      values: { a: { label: 'A', requires: { target: 'next', colour: 'red' } } },
    }],
    ['a requires listing its answers', { ...CHOICE, values: { a: { label: 'A', requires: { target: ['next'] } } } }],
    ['an excludes naming no question', { ...CHOICE, values: { a: { label: 'A', excludes: { colour: 'red' } } } }],
    ['a requires that is no object', { ...CHOICE, values: { a: { label: 'A', requires: 'react' } } }],
    ['a choice default that is no string', { ...CHOICE, default: ['single-page'] }],
    ['a none that is no object', { ...CHOICE, none: 'none' }],
    ['a multi default that is no list', { ...MULTI, default: 'en' }],
    ['a multi default holding no string', { ...MULTI, default: [1] }],
    ['a minimum that is no number', { ...MULTI, minimum: '1' }],
  ])('refuses %s', (_case, question) => {
    const fits = isQuestionData(question);

    expect(fits).toBe(false);
  });
});

describe('isOptional', () => {
  it('follows Answers, not whether the question has none', () => {
    const styling = isOptional('styling');
    const e2e = isOptional('e2e');
    const testing = isOptional('testing');

    expect([
      styling,
      e2e,
      testing,
    ]).toEqual([
      true,
      true,
      false,
    ]);
  });
});

describe('unaskedValueOf', () => {
  it('answers nothing for a key Answers may leave out', () => {
    const store = unaskedValueOf(questionOf('store'));
    expect(store).toBeUndefined();
    const surfaces = unaskedValueOf(questionOf('surfaces'));
    expect(surfaces).toBeUndefined();
    const nodeVersion = unaskedValueOf(questionOf('nodeVersion'));
    expect(nodeVersion).toBeUndefined();
  });

  it('answers the default for a key Answers requires', () => {
    const testing = unaskedValueOf(questionOf('testing'));
    expect(testing).toBe('vitest');
    const agents = unaskedValueOf(questionOf('agents'));
    const expected = ['claude-code'];
    expect(agents).toEqual(expected);
  });
});

describe('refuseDuplicates', () => {
  it('names the field a repeated value came from and passes distinct ones', () => {
    expect(() => {
      refuseDuplicates(['esm', 'esm'], 'conditions');
    }).toThrow('conditions must not contain duplicate values');

    expect(() => {
      refuseDuplicates(['esm', 'cjs'], 'conditions');
    }).not.toThrow();
  });
});
