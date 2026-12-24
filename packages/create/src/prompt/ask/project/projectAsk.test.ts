import { scriptedPrompter } from '@mocks/scriptedPrompter';
import { expect, it } from 'vitest';

import { manifestReader } from '@choices/read/manifest/manifestReader';

import { projectAsk } from './projectAsk';

const questions = await manifestReader();

it('asks the framework first, then what its shell offers', async () => {
  const { prompter, messages } = scriptedPrompter({ Framework: ['expo'] });

  const answered = await projectAsk(prompter, questions, { layout: 'single' });

  expect(messages[0]).toBe('Framework');
  expect(messages).not.toContain('Repository layout');

  expect(answered).toMatchObject({
    target: 'expo',
    layout: 'single',
    testing: 'jest',
  });
});

it('asks the workspace questions after the ones of the shell', async () => {
  const { prompter, messages } = scriptedPrompter();

  await projectAsk(prompter, questions, { layout: 'single' });

  const closing = messages.slice(-3);

  expect(closing).toStrictEqual([
    'Type safety',
    'AI agents',
    'AI plugins',
  ]);
});

it('never asks a given framework', async () => {
  const { prompter, messages } = scriptedPrompter();

  const answered = await projectAsk(prompter, questions, { target: 'typescript' });

  expect(messages).not.toContain('Framework');
  expect(answered.target).toBe('typescript');
});

it('refuses a target that is not one shell', async () => {
  const { prompter } = scriptedPrompter();

  const asking = projectAsk(prompter, questions, { target: ['next', 'expo'] });

  await expect(asking).rejects.toThrow('--target names one shell');
});
