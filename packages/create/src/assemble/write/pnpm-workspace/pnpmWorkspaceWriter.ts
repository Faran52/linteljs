import { type Share, stringsOf } from '../../utils/shareUtils';

// No `packages:` key: a single project's file exists for `allowBuilds`.
export const pnpmWorkspaceWriter = (share: Share): string => {
  const entries = stringsOf(share, 'allowBuilds')
    .toSorted((left, right) => {
      return left.localeCompare(right, 'en');
    })
    .map((name) => {
      // `@` opens a reserved YAML indicator, so a scoped name as a bare key fails to parse.
      return `  '${name}': true\n`;
    })
    .join('');

  return `allowBuilds:\n${entries}`;
};
