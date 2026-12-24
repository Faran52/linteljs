import { parseArgs } from 'node:util';

import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Question } from '@choices/read/manifest/manifestReader';

import {
  answerOptions,
  type WalkedAnswers,
  walkedAnswers,
} from './answerUtils';

const questions: Question[] = [
  {
    key: 'target',
    flag: 'target',
    prompt: 'Target',
    kind: 'choice',
    scope: 'project',
    default: 'next',
    values: {},
  },
  {
    key: 'languages',
    flag: 'languages',
    prompt: 'Languages',
    kind: 'multi',
    scope: 'project',
    default: [],
    values: {},
  },
  {
    key: 'typeSafety',
    flag: 'type-safety',
    prompt: 'Type safety',
    kind: 'choice',
    scope: 'workspace',
    default: 'strict',
    values: {},
  },
];

const walked = (...args: string[]): WalkedAnswers => {
  const { tokens } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      project: { type: 'string' },
      add: { type: 'string' },
      yes: { type: 'boolean' },
      ...answerOptions(questions),
    },
    tokens: true,
  });

  return walkedAnswers(tokens, questions);
};

describe('answerOptions', () => {
  it('declares a string option per flag', () => {
    const options = answerOptions(questions);

    expect(options).toEqual({
      'target': { type: 'string' },
      'languages': { type: 'string' },
      'type-safety': { type: 'string' },
    });
  });
});

describe('walkedAnswers', () => {
  it('answers on the workspace with no --project, skipping other tokens', () => {
    const answers = walked(
      'name',
      '--yes',
      '--add',
      'ui',
      '--target',
      'next',
      '--languages',
      'en,,de',
      '--type-safety',
      'relaxed',
    );

    expect(answers).toEqual({
      answers: {
        target: 'next',
        languages: ['en', 'de'],
        typeSafety: 'relaxed',
      },
      projects: [],
      strays: [],
    });
  });

  it('opens no project from a --project whose value is missing', () => {
    const { tokens } = parseArgs({
      args: ['--project'],
      options: { project: { type: 'string' } },
      strict: false,
      tokens: true,
    });
    const answers = walkedAnswers(tokens, questions);

    expect(answers).toStrictEqual({
      answers: {},
      projects: [],
      strays: [],
    });
  });

  it('answers nothing of a project from a flag no question has', () => {
    const answers = walked('--project', 'web', '--add', 'ui');

    expect(answers.projects).toEqual([{
      name: 'web',
      answers: {},
    }]);
  });

  it('keeps the last of a repeated choice and joins a repeated list', () => {
    const answers = walked('--target', 'next', '--target', 'nuxt', '--languages', 'en', '--languages', 'de');

    expect(answers.answers).toEqual({
      target: 'nuxt',
      languages: ['en', 'de'],
    });
  });

  it('gives each --project the answers after it and the workspace its own anywhere', () => {
    const answers = walked(
      '--languages',
      'en',
      '--project',
      'web',
      '--target',
      'next',
      '--type-safety',
      'relaxed',
      '--project',
      'lib',
    );

    expect(answers).toEqual({
      answers: {
        layout: 'monorepo',
        typeSafety: 'relaxed',
      },
      projects: [
        {
          name: 'web',
          answers: { target: 'next' },
        },
        {
          name: 'lib',
          answers: {},
        },
      ],
      strays: ['--languages'],
    });
  });
});
