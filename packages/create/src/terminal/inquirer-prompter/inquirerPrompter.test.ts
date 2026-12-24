import {
  checkbox,
  input,
  select,
} from '@inquirer/prompts';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { inquirerPrompter } from './inquirerPrompter';

vi.mock('@inquirer/prompts', () => {
  const inquirerPrompts = {
    select: vi.fn(),
    checkbox: vi.fn(),
    input: vi.fn(),
  };
  return inquirerPrompts;
});

const exitError = (): Error => {
  const error = new Error('User force closed the prompt');
  error.name = 'ExitPromptError';

  return error;
};

const OPTIONS = [
  {
    value: 'react',
    label: 'React',
    hint: 'a library',
  },
  {
    value: 'vue',
    label: 'Vue',
  },
];

beforeEach(() => {
  vi.resetAllMocks();
});

describe('select', () => {
  it('passes the default, a window that shows every option and each hint as a description', async () => {
    vi.mocked(select).mockResolvedValue('vue');

    const picked = await inquirerPrompter.select({
      message: 'Framework',
      initialValue: 'react',
      options: OPTIONS,
    });

    expect(picked).toBe('vue');

    const requests = vi.mocked(select)
      .mock.calls
      .flat();

    expect(requests).toStrictEqual([{
      message: 'Framework',
      default: 'react',
      pageSize: 2,
      choices: [
        {
          value: 'react',
          name: 'React',
          description: 'a library',
        },
        {
          value: 'vue',
          name: 'Vue',
        },
      ],
    }]);
  });

  it('keeps a window of one when there is no option', async () => {
    vi.mocked(select).mockResolvedValue('');

    await inquirerPrompter.select({
      message: 'Framework',
      initialValue: '',
      options: [],
    });

    expect(select).toHaveBeenCalledWith(expect.objectContaining({ pageSize: 1 }));
  });

  it('answers the cancel symbol when the user leaves the prompt', async () => {
    vi.mocked(select).mockRejectedValue(exitError());

    const picked = await inquirerPrompter.select({
      message: 'Framework',
      initialValue: 'react',
      options: OPTIONS,
    });
    const isCancelled = inquirerPrompter.isCancel(picked);

    expect(isCancelled).toBe(true);
  });

  it('rethrows any other error', async () => {
    const failure = new Error('broken');
    vi.mocked(select).mockRejectedValue(failure);

    const asking = inquirerPrompter.select({
      message: 'Framework',
      initialValue: 'react',
      options: OPTIONS,
    });

    await expect(asking).rejects.toBe(failure);
  });

  it('rethrows a thrown value that is not an Error', async () => {
    vi.mocked(select).mockRejectedValue('ExitPromptError');

    const asking = inquirerPrompter.select({
      message: 'Framework',
      initialValue: 'react',
      options: OPTIONS,
    });

    await expect(asking).rejects.toBe('ExitPromptError');
  });
});

describe('multiselect', () => {
  it('checks the initial values and passes required', async () => {
    vi.mocked(checkbox).mockResolvedValue(['vue']);

    const picked = await inquirerPrompter.multiselect({
      message: 'Extras',
      initialValues: ['vue'],
      required: true,
      options: OPTIONS,
    });

    expect(picked).toEqual(['vue']);

    expect(checkbox).toHaveBeenCalledWith({
      message: 'Extras',
      required: true,
      pageSize: 2,
      choices: [
        {
          value: 'react',
          name: 'React',
          description: 'a library',
          checked: false,
        },
        {
          value: 'vue',
          name: 'Vue',
          checked: true,
        },
      ],
    });
  });

  it('answers the cancel symbol when the user leaves the prompt', async () => {
    vi.mocked(checkbox).mockRejectedValue(exitError());

    const picked = await inquirerPrompter.multiselect({
      message: 'Extras',
      initialValues: [],
      required: false,
      options: OPTIONS,
    });
    const isCancelled = inquirerPrompter.isCancel(picked);

    expect(isCancelled).toBe(true);
  });
});

describe('text', () => {
  const validate = (value: string): string | undefined => {
    return value === '' ? 'Needs a name' : undefined;
  };

  it('passes the message and the default', async () => {
    vi.mocked(input).mockResolvedValue('app');

    const typed = await inquirerPrompter.text({
      message: 'Name',
      initialValue: 'web',
      validate,
    });
    expect(typed).toBe('app');

    expect(input).toHaveBeenCalledWith(expect.objectContaining({
      message: 'Name',
      default: 'web',
    }));
  });

  it('maps a passing validation to true and keeps a failing one\'s message', async () => {
    vi.mocked(input)
      .mockImplementation(async ({ validate: check }) => {
        const passing = await check?.('app');
        const failing = await check?.('');

        return `${String(passing)}, ${String(failing)}`;
      });

    const typed = await inquirerPrompter.text({
      message: 'Name',
      initialValue: '',
      validate,
    });

    expect(typed).toBe('true, Needs a name');
  });

  it('answers the cancel symbol when the user leaves the prompt', async () => {
    vi.mocked(input).mockRejectedValue(exitError());

    const typed = await inquirerPrompter.text({
      message: 'Name',
      initialValue: '',
      validate,
    });
    const isCancelled = inquirerPrompter.isCancel(typed);

    expect(isCancelled).toBe(true);
  });
});

it('reads an answer as no cancel', () => {
  const isCancelled = inquirerPrompter.isCancel('react');
  const isSymbolCancelled = inquirerPrompter.isCancel(Symbol('cancelled'));

  expect(isCancelled).toBe(false);
  expect(isSymbolCancelled).toBe(false);
});
