import { expect, it } from 'vitest';

import { type Question } from '../read/manifest/manifestReader';

import { shellOf } from './shellUtils';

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
