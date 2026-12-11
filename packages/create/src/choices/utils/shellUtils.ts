import { type Question } from '../read/manifest/manifestReader';

// A target's folder under templates/shells/.
export const shellOf = (questions: readonly Question[], target: string): string => {
  const shell = questions
    .find((question) => {
      return question.key === 'target';
    })
    ?.values[target]
    ?.shell;

  if (shell === undefined) {
    throw new Error(`target ${target} names no shell`);
  }

  return shell;
};
