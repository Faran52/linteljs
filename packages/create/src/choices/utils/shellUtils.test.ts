import { expect, it } from 'vitest';

import { type Catalog } from '../read/catalog/catalogReader';
import { type Question } from '../read/manifest/manifestReader';

import { shellOf, shellOffersOf } from './shellUtils';

const target = (values: Question['values']): Question => {
  const question: Question = {
    key: 'target',
    flag: 'target',
    prompt: 'Target',
    kind: 'choice',
    scope: 'project',
    default: 'react',
    values,
  };

  return question;
};

it('names the shell a target value carries', () => {
  const questions = [target({ react: { label: 'React', shell: 'vite-react' } })];
  const shell = shellOf(questions, 'react');

  expect(shell).toBe('vite-react');
});

it('refuses a target with no shell, or no target question', () => {
  const questions = [target({ react: { label: 'React' } })];

  const bare = () => {
    return shellOf(questions, 'react');
  };

  const none = () => {
    return shellOf([], 'react');
  };

  expect(bare).toThrow('target react names no shell');
  expect(none).toThrow('target react names no shell');
});

it('offers per question what the shell covers, nothing where it has no folder, and leaves the always-asked out', () => {
  const question = (key: Question['key']): Question => {
    const asked: Question = {
      key,
      flag: key,
      prompt: key,
      kind: 'choice',
      scope: 'project',
      default: '',
      values: {},
    };

    return asked;
  };

  const questions = [
    question('target'),
    question('styling'),
    question('router'),
    question('languages'),
  ];
  const catalog: Catalog = {
    values: { styling: ['css'] },
    languages: ['en'],
    defaults: { store: 'zustand' },
  };

  const offers = shellOffersOf(questions, catalog);

  expect(offers).toEqual({
    offered: {
      styling: ['css'],
      router: [],
      languages: ['en'],
    },
    defaults: { store: 'zustand' },
  });
});
