import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Catalog } from '../read/catalog/catalogReader';
import { type Question } from '../read/manifest/manifestReader';

import {
  choiceDefaultOf,
  multiDefaultOf,
  sharedDefaulted,
  shellDefaulted,
} from './defaultUtils';

const question = (fallback: string | string[]): Question => {
  const built: Question = {
    key: 'languages',
    flag: 'languages',
    prompt: 'Languages',
    kind: Array.isArray(fallback) ? 'multi' : 'choice',
    scope: 'project',
    default: fallback,
    values: {},
  };

  return built;
};

describe('multiDefaultOf', () => {
  it('keeps the defaults that are offered', () => {
    const asked = question(['en', 'ar']);
    const kept = multiDefaultOf(asked, ['ar', 'ja']);

    expect(kept).toEqual(['ar']);
  });
});

describe('choiceDefaultOf', () => {
  it('takes the default where offered', () => {
    const asked = question('ar');
    const kept = choiceDefaultOf(asked, ['en', 'ar'], 'en');

    expect(kept).toBe('ar');
  });

  it('takes the first offer when the default is not offered', () => {
    const asked = question('gone');
    const kept = choiceDefaultOf(asked, ['en', 'ar'], 'en');

    expect(kept).toBe('en');
  });
});

const catalogWith = (defaults: Catalog['defaults']): Catalog => {
  const catalog: Catalog = {
    values: {},
    languages: [],
    defaults,
  };

  return catalog;
};

describe('shellDefaulted', () => {
  it('takes the shell default for its key', () => {
    const catalog = catalogWith({ languages: ['ja'] });
    const defaulted = shellDefaulted(question(['en']), catalog);

    expect(defaulted.default).toEqual(['ja']);
  });

  it('keeps the question default where the shell names none', () => {
    const catalog = catalogWith({ testing: 'vitest' });
    const defaulted = shellDefaulted(question(['en']), catalog);

    expect(defaulted.default).toEqual(['en']);
  });
});

describe('sharedDefaulted', () => {
  it('takes each default any shell has, once', () => {
    const catalogs = [catalogWith({ languages: ['ja'] }), catalogWith({ languages: ['ar', 'ja'] })];
    const defaulted = sharedDefaulted(question(['en']), catalogs);

    expect(defaulted.default).toEqual(['ja', 'ar']);
  });

  it('leaves out a question default every shell replaces', () => {
    const defaulted = sharedDefaulted(question(['en', 'ja']), [catalogWith({ languages: ['ja'] })]);

    expect(defaulted.default).toEqual(['ja']);
  });
});
