import {
  isShare,
  type Share,
  stringOf,
  stringsOf,
} from '../../utils/shareUtils';

const byName = (left: string, right: string): number => {
  return left.localeCompare(right, 'en');
};

// `@` opens a reserved YAML indicator, so a scoped name as a bare key fails to parse.
const allowBuildsOf = (share: Share): string[] => {
  return stringsOf(share, 'allowBuilds')
    .toSorted(byName)
    .map((name) => {
      return `  '${name}': true\n`;
    });
};

const overridesOf = (share: Share, versions: Readonly<Record<string, string>>): string[] => {
  const value = share['overrides'];

  if (value === undefined) {
    return [];
  }

  if (!Array.isArray(value)) {
    throw new Error('share key overrides must be a list');
  }

  return value
    .map((override) => {
      if (!isShare(override)) {
        throw new Error('share key overrides must list objects');
      }

      const name = stringOf(override, 'name');
      const version = versions[name];

      if (version === undefined) {
        throw new Error(`${name} has no version`);
      }

      return `  '${stringOf(override, 'parent')}>${name}': '${version}'\n`;
    })
    .toSorted(byName);
};

// No `packages:` key: a single project's file exists for its install settings; an empty block is left out.
export const pnpmWorkspaceWriter = (share: Share, versions: Readonly<Record<string, string>>): string => {
  return Object.entries({
    allowBuilds: allowBuildsOf(share),
    overrides: overridesOf(share, versions),
  })
    .filter(([, entries]) => {
      return entries.length > 0;
    })
    .map(([key, entries]) => {
      return `${key}:\n${entries.join('')}`;
    })
    .join('\n');
};
