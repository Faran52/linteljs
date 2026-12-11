import { type Answers, type Artifact } from '@config/types';

import { emitted } from '../../utils/artifactUtils';
import { earlyReleases } from '../../utils/packageJsonUtils';

// pnpm's two days, in seconds. Bun 1.2 ignores the keys, 1.3.0 honours them; an exclusion is a name or name@version.
const bunfig = (answers: Answers): string => {
  const excludes = [
    '@linteljs/eslint-config',
    '@linteljs/eslint-plugin',
    ...earlyReleases(answers),
  ]
    .map((entry) => {
      return `"${entry}"`;
    })
    .join(', ');

  return `[install]\nminimumReleaseAge = 172800\nminimumReleaseAgeExcludes = [${excludes}]\n`;
};

export const bunfigEmitter = (answers: Answers): Artifact[] => {
  const text = bunfig(answers);
  const artifacts: Artifact[] = answers.packageManager === 'bun' ? [emitted('package', 'bunfig.toml', text)] : [];

  return artifacts;
};
