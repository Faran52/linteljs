import { expect, it } from 'vitest';

import { defaultsPrompter } from './defaultsPrompter';

const OPTIONS = [
  {
    value: 'react',
    label: 'React',
  },
  {
    value: 'vue',
    label: 'Vue',
  },
];

it('answers a select with its initial value', async () => {
  const picked = await defaultsPrompter.select({
    message: 'Framework',
    initialValue: 'vue',
    options: OPTIONS,
  });

  expect(picked).toBe('vue');
});

it('answers a multiselect with its initial values', async () => {
  const picked = await defaultsPrompter.multiselect({
    message: 'Extras',
    initialValues: ['react'],
    required: false,
    options: OPTIONS,
  });

  expect(picked).toEqual(['react']);
});

it('answers a text with its initial value', async () => {
  const typed = await defaultsPrompter.text({
    message: 'Name',
    initialValue: 'web',
    validate: () => {
      return 'never asked';
    },
  });

  expect(typed).toBe('web');
});

it('reads only a symbol as a cancel', () => {
  const isAnswerCancelled = defaultsPrompter.isCancel('react');
  const isSymbolCancelled = defaultsPrompter.isCancel(Symbol('cancelled'));

  expect(isAnswerCancelled).toBe(false);
  expect(isSymbolCancelled).toBe(true);
});
