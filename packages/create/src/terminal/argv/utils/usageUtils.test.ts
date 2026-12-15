import { expect, it } from 'vitest';

import { type Question } from '@choices/read/manifest/manifestReader';

import { answerUsage } from './usageUtils';

const questions: Question[] = [
  {
    key: 'target',
    flag: 'target',
    prompt: 'Target',
    kind: 'choice',
    scope: 'project',
    default: 'next',
    values: {
      next: { label: 'Next' },
      typescript: { label: 'TypeScript' },
    },
  },
  {
    key: 'agents',
    flag: 'agents',
    prompt: 'Agents',
    kind: 'multi',
    scope: 'workspace',
    default: [],
    values: { claude: { label: 'Claude' } },
  },
];

it('lines up one line per question, its values and its scope', () => {
  const text = answerUsage(questions);

  expect(text).toBe('  --target <value>  next, typescript\n  --agents <list>   claude (workspace)');
});
