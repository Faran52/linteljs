import { releaseAgeExcludedOf, type Share } from '../../utils/shareUtils';

// pnpm's two days, in seconds; an exclusion is a name or name@version.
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
