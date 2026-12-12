import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { QUESTIONS } from '@config/vocabulary';

import questions from '../../../templates/common/questions.json' with { type: 'json' };

import { vocabularyFor } from './vocabularyUtils';

const VOCABULARY = join(import.meta.dirname, '../../config/vocabulary.ts');

const questionOf = (key: string, type: string, values: string[]): object => {
  const entries = values
    .map((name) => {
      const label = { label: name };
      const entry: [string, typeof label] = [name, label];

      return entry;
    });
  const named = Object.fromEntries(entries);
  const question = {
    key,
    type,
    values: named,
  };

  return question;
};

describe('vocabularyFor', () => {
  it('matches the committed src/config/vocabulary.ts', async () => {
    const committed = await readFile(VOCABULARY, 'utf8');
    const generated = vocabularyFor(questions);

    expect(generated).toBe(committed);
  });

  it('carries every question as questions.json holds it', () => {
    expect(QUESTIONS).toStrictEqual(questions);
  });

  it('throws naming a question without a string type', () => {
    const untyped = [{ key: 'target', values: {} }];

    expect(() => {
      return vocabularyFor(untyped);
    }).toThrow('target has no string type');
  });

  it('emits no union for a text question', () => {
    const text = [questionOf('layout', 'Layout', ['single']), {
      key: 'nodeVersion',
      kind: 'text',
      pattern: String.raw`^\d+`,
    }];
    const vocabulary = vocabularyFor(text);
    const unions = vocabulary.match(/export type (?!AnswerKey)/gu);

    expect(unions).toHaveLength(1);
    expect(vocabulary).toContain('nodeVersion');
  });

  it('continues a string past the line limit on + lines', () => {
    const description = 'word '
      .repeat(60)
      .trim();
    const long = [{ key: 'nodeVersion', description }];
    const lines = vocabularyFor(long)
      .split('\n');
    const longest = Math.max(...lines
      .map((line) => {
        return line.length;
      }));
    const continued = lines
      .filter((line) => {
        return line
          .trimStart()
          .startsWith('+ \'');
      });

    expect(longest).toBeLessThanOrEqual(120);
    expect(continued).toHaveLength(2);
  });

  it('throws naming both questions when a shared type lists different values', () => {
    const differing = [questionOf('browser', 'Browser', ['chrome']), questionOf('browsers', 'Browser', ['firefox'])];

    expect(() => {
      return vocabularyFor(differing);
    }).toThrow('browser and browsers share type Browser');
  });

  it('emits a shared type once', () => {
    const shared = [questionOf('browser', 'Browser', ['chrome']), questionOf('browsers', 'Browser', ['chrome'])];
    const unions = vocabularyFor(shared).match(/export type Browser /gu);

    expect(unions).toHaveLength(1);
  });

  it('throws on anything but an array of keyed questions', () => {
    expect(() => {
      return vocabularyFor([{ type: 'Browser' }]);
    }).toThrow('not an array of keyed questions');
  });

  it('leaves `none` out of the union', () => {
    const optional = [{ ...questionOf('e2e', 'E2e', ['playwright']), none: { label: 'None' } }];
    const text = vocabularyFor(optional);

    expect(text).toContain('export type E2e = \'playwright\';');
  });

  it('writes a non-string scalar bare', () => {
    const flagged = [{
      ...questionOf('e2e', 'E2e', ['playwright']),
      order: 1,
      hidden: false,
    }];
    const text = vocabularyFor(flagged);

    expect(text).toContain('order: 1,');
    expect(text).toContain('hidden: false,');
  });

  it('names every question key in AnswerKey, in order', () => {
    const keyed = [questionOf('browser', 'Browser', ['chrome']), questionOf('e2e', 'E2e', ['playwright'])];
    const text = vocabularyFor(keyed);

    expect(text).toContain('export type AnswerKey = \'browser\' | \'e2e\';');
  });
});
