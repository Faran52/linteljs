import {
  checkbox,
  input,
  select,
} from '@inquirer/prompts';

import { type Prompter, type PromptOption } from '../types';

interface InquirerChoice {
  value: string;
  name: string;
  description?: string;
}

const CANCELLED = Symbol('cancelled');

// Matched on the name: the error is constructed in `@inquirer/core`, a transitive dependency.
const cancellable = async <T>(asked: Promise<T>): Promise<T | symbol> => {
  try {
    return await asked;
  }
  catch (error) {
    if (error instanceof Error && error.name === 'ExitPromptError') {
      return CANCELLED;
    }

    throw error;
  }
};

const choiceOf = (option: PromptOption): InquirerChoice => {
  const choice = {
    value: option.value,
    name: option.label,
    ...(option.hint === undefined ? {} : { description: option.hint }),
  };

  return choice;
};

// The default window is seven, which hides the last options behind a scroll.
const pageSizeOf = (options: PromptOption[]): number => {
  return Math.max(options.length, 1);
};

export const inquirerPrompter: Prompter = {
  select: async ({
    message,
    initialValue,
    options,
  }) => {
    return await cancellable(select({
      message,
      default: initialValue,
      pageSize: pageSizeOf(options),
      choices: options.map(choiceOf),
    }));
  },
  multiselect: async ({
    message,
    initialValues,
    required,
    options,
  }) => {
    return await cancellable(checkbox({
      message,
      required,
      pageSize: pageSizeOf(options),
      choices: options
        .map((option) => {
          const choice = {
            ...choiceOf(option),
            checked: initialValues.includes(option.value),
          };

          return choice;
        }),
    }));
  },
  text: async ({
    message,
    initialValue,
    validate,
  }) => {
    return await cancellable(input({
      message,
      default: initialValue,
      validate: (value) => {
        return validate(value) ?? true;
      },
    }));
  },
  isCancel: (value): value is symbol => {
    return value === CANCELLED;
  },
};
