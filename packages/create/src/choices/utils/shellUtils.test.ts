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
    default: 'vite-react',
    values,
  };

  return question;
};

it('names a target value its own shell folder', () => {
  const questions = [target({ 'vite-react': { label: 'React' } })];
  const shell = shellOf(questions, 'vite-react');

  expect(shell).toBe('vite-react');
});

it('refuses a target that is no value, or no target question', () => {
  const questions = [target({ 'vite-react': { label: 'React' } })];

  const unknown = () => {
    return shellOf(questions, 'gone');
  };

  const none = () => {
    return shellOf([], 'vite-react');
  };

  expect(unknown).toThrow('target gone has no folder under templates/shells/');
  expect(none).toThrow('target vite-react has no folder under templates/shells/');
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
