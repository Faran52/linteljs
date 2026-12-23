import { type Prompter } from '@terminal';

export interface Scripted {
  prompter: Prompter;
  // Every message, in the order it was asked.
  messages: string[];
}

type Answers = Readonly<Record<string, readonly string[]>>;

const CANCEL = Symbol('cancel');

// Answers a message from its queue, in turn, and takes the default of a message with none. A text answer its prompt
// refuses is asked again, as a terminal does. A refused default throws, as does a prompt opened over another.
export const scriptedPrompter = (answers: Answers = {}, cancelAt = 'never'): Scripted => {
  const messages: string[] = [];
  const queues = new Map(Object.entries(answers)
    .map(([message, queued]): [string, string[]] => {
      const queue: [string, string[]] = [message, [...queued]];

      return queue;
    }));
  let isOpen = false;

  const asked = async <T>(message: string, answer: (queued: string | undefined) => T): Promise<T | symbol> => {
    if (isOpen) {
      throw new Error(`${message} was asked over another prompt`);
    }

    isOpen = true;
    messages.push(message);
    await Promise.resolve();
    isOpen = false;

    const queued = queues
      .get(message)
      ?.shift();

    return message === cancelAt ? CANCEL : answer(queued);
  };

  const prompter: Prompter = {
    select: async ({ message, initialValue }) => {
      return await asked(message, (queued = initialValue) => {
        return queued;
      });
    },
    multiselect: async ({ message, initialValues }) => {
      return await asked(message, (queued) => {
        return queued?.split(',') ?? initialValues;
      });
    },
    text: async (request) => {
      const {
        message,
        initialValue,
        validate,
      } = request;
      const answer = await asked(message, (queued = initialValue) => {
        return queued;
      });

      if (typeof answer === 'symbol' || validate(answer) === undefined) {
        return answer;
      }

      if (answer === initialValue) {
        throw new Error(`${message} refuses its default`);
      }

      return await prompter.text(request);
    },
    isCancel: (value): value is symbol => {
      return value === CANCEL;
    },
  };

  const scripted: Scripted = {
    prompter,
    messages,
  };

  return scripted;
};
