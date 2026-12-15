import { releaseAgeExcludedOf, type Share } from '../../utils/shareUtils';

// pnpm's two days, in seconds. Bun 1.2 ignores the keys, 1.3.0 honours them; an exclusion is a name or name@version.
export const bunfigWriter = (share: Share, versions: Readonly<Record<string, string>>): string => {
  const excludes = [
    '@linteljs/eslint-config',
    '@linteljs/eslint-plugin',
    ...releaseAgeExcludedOf(share, versions),
  ]
    .map((entry) => {
      return `"${entry}"`;
    })
    .join(', ');

  return `[install]\nminimumReleaseAge = 172800\nminimumReleaseAgeExcludes = [${excludes}]\n`;
};
