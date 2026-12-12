import { ANSWERS } from '../registry';

import {
  readAnswer,
  refuseDuplicates,
  unaskedValueOf,
} from './readUtils';

import type { TextRecord } from '../types';

describe('readAnswer', () => {
  it('reads a choice', () => {
    const answer = readAnswer(ANSWERS.testing, 'none');
    expect(answer).toBe('none');

    expect(() => {
      return readAnswer(ANSWERS.testing, 'mocha');
    }).toThrow('testing must be one of: vitest, jest, none');
  });

  it('reads an optional choice', () => {
    const answer = readAnswer(ANSWERS.form, 'tanstack-form');
    expect(answer).toBe('tanstack-form');
    const missing = readAnswer(ANSWERS.form, undefined);
    expect(missing).toBeUndefined();

    expect(() => {
      return readAnswer(ANSWERS.form, 'formik');
    }).toThrow('form must be one of: tanstack-form, react-hook-form');
  });

  it('reads a multi', () => {
    const answer = readAnswer(ANSWERS.agents, ['codex', 'cursor']);
    const expected = ['codex', 'cursor'];
    expect(answer).toEqual(expected);

    expect(() => {
      return readAnswer(ANSWERS.agents, ['gemini']);
    }).toThrow('agents must be one of: claude-code, codex, copilot, cursor');

    expect(() => {
      return readAnswer(ANSWERS.agents, 'codex');
    }).toThrow('agents must be an array');
  });

  it('reads an optional multi', () => {
    const answer = readAnswer(ANSWERS.surfaces, ['popup']);
    const expected = ['popup'];
    expect(answer).toEqual(expected);
    const missing = readAnswer(ANSWERS.surfaces, undefined);
    expect(missing).toBeUndefined();

    expect(() => {
      return readAnswer(ANSWERS.surfaces, ['sidebar']);
    }).toThrow('surfaces must be one of: popup, background, devtools-panel');

    expect(() => {
      return readAnswer(ANSWERS.browsers, []);
    }).toThrow('browsers must contain at least 1 value');
  });

  it('reads a text', () => {
    const answer = readAnswer(ANSWERS.packageManagerVersion, '12.5.1');
    expect(answer).toBe('12.5.1');
    const missing = readAnswer(ANSWERS.packageManagerVersion, undefined);
    expect(missing).toBeUndefined();

    expect(() => {
      return readAnswer(ANSWERS.packageManagerVersion, 12);
    }).toThrow('packageManagerVersion must be a string');

    expect(() => {
      return readAnswer(ANSWERS.nodeVersion, 26);
    }).toThrow('nodeVersion must be a string');
  });

  it('names the pattern a string fails, not a type', () => {
    const { pattern } = ANSWERS.nodeVersion;

    expect(() => {
      return readAnswer(ANSWERS.nodeVersion, '26');
    }).toThrow(`nodeVersion must match ${pattern}`);
  });
});

describe('readAnswer, on the wrong shape', () => {
  it('refuses a value wrapped in an array where one value belongs', () => {
    expect(() => {
      return readAnswer(ANSWERS.testing, ['vitest']);
    }).toThrow('testing must be one of: vitest, jest, none');

    expect(() => {
      return readAnswer(ANSWERS.agents, [['codex']]);
    }).toThrow('agents must be one of: claude-code, codex, copilot, cursor');

    expect(() => {
      return readAnswer(ANSWERS.packageManagerVersion, ['12.5.1']);
    }).toThrow('packageManagerVersion must be a string');
  });

  it('reads a pattern with unicode semantics, as the JSON schema does', () => {
    const record: TextRecord = {
      kind: 'text',
      key: 'probe',
      pattern: '^.$',
    };

    const answer = readAnswer(record, '\u{1F600}');
    expect(answer).toBe('\u{1F600}');
  });
});

describe('unaskedValueOf', () => {
  it('lets the kind decide, not a default the record carries', () => {
    const unaskedValue = unaskedValueOf({
      ...ANSWERS.testing,
      kind: 'optionalChoice',
      none: { label: 'None' },
    });
    expect(unaskedValue).toBeUndefined();
  });

  it('answers nothing for a kind a target never asks', () => {
    const store = unaskedValueOf(ANSWERS.store);
    expect(store).toBeUndefined();
    const router = unaskedValueOf(ANSWERS.router);
    expect(router).toBeUndefined();
  });

  it('answers the default for the two kinds required in Answers', () => {
    const testing = unaskedValueOf(ANSWERS.testing);
    expect(testing).toBe('vitest');
    const agents = unaskedValueOf(ANSWERS.agents);
    const expected = ['claude-code'];
    expect(agents).toEqual(expected);
  });

  it('answers undefined for the three kinds optional in Answers', () => {
    const form = unaskedValueOf(ANSWERS.form);
    expect(form).toBeUndefined();
    const surfaces = unaskedValueOf(ANSWERS.surfaces);
    expect(surfaces).toBeUndefined();
    const nodeVersion = unaskedValueOf(ANSWERS.nodeVersion);
    expect(nodeVersion).toBeUndefined();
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
