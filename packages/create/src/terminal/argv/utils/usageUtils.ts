import { type Question } from '@choices/read/manifest/manifestReader';

const labelOf = ({ flag, kind }: Question): string => {
  const shape = kind === 'multi' ? 'list' : 'value';

  return `--${flag} <${shape}>`;
};

const widthOf = (labels: readonly string[]): number => {
  return Math.max(...labels
    .map((label) => {
      return label.length;
    }));
};

export const answerUsage = (questions: readonly Question[]): string => {
  const width = widthOf(questions.map(labelOf));

  return questions
    .map((question) => {
      const values = Object.keys(question.values)
        .join(', ');
      const scope = question.scope === 'workspace' ? ' (workspace)' : '';

      return `  ${labelOf(question).padEnd(width)}  ${values}${scope}`;
    })
    .join('\n');
};
