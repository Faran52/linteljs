import {
  isAnswerKey,
  isOptional,
  questionOf,
  readAnswer,
  readValue,
  refuseDuplicates,
  unaskedValueOf,
} from './readUtils';

describe('readAnswer', () => {
  it('reads a choice', () => {
    const answer = readAnswer('testing', 'none');
    expect(answer).toBe('none');

    expect(() => {
      return readAnswer('testing', 'mocha');
    }).toThrow('testing must be one of: vitest, jest, none');

    expect(() => {
      return readAnswer('testing', undefined);
    }).toThrow('testing must be one of: vitest, jest, none');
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
    const answer = readAnswer('e2e', 'none');

    expect(answer).toBeUndefined();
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
    }).toThrow('agents must be one of: claude-code, codex, copilot, cursor');

    expect(() => {
      return readAnswer('agents', 'codex');
    }).toThrow('agents must be an array');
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
  });

  it('reads a text', () => {
    const answer = readAnswer('packageManagerVersion', '12.5.1');
    expect(answer).toBe('12.5.1');
    const missing = readAnswer('packageManagerVersion', undefined);
    expect(missing).toBeUndefined();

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
    }).toThrow('testing must be one of: vitest, jest, none');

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
