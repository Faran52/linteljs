import {
  isShare,
  releaseAgeExcludedOf,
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

const releaseAgeOf = (share: Share, versions: Readonly<Record<string, string>>): string[] => {
  const excluded = releaseAgeExcludedOf(share, versions);
  const entries = ['@linteljs/*', ...excluded];

  return entries
    .map((entry) => {
      return `  - '${entry}'\n`;
    });
};

const catalogEntriesOf = (catalog: Readonly<Record<string, string>>): string[] => {
  return Object.entries(catalog)
    .map(([name, version]) => {
      return `  '${name}': '${version}'\n`;
    });
};

const blockOf = (key: string, entries: readonly string[]): string => {
  return `${key}:\n${entries.join('')}`;
};

// A single project lists no `packages:` and no `catalog:`: its file exists for its install settings; an empty block is
// left out.
export const pnpmWorkspaceWriter = (
  share: Share,
  versions: Readonly<Record<string, string>>,
  packages: readonly string[],
  catalog: Readonly<Record<string, string>>,
): string => {
  const globs = packages
    .map((glob) => {
      return `  - '${glob}'\n`;
    });
  const listed = globs.length === 0 ? [] : [blockOf('packages', globs)];
  const catalogEntries = catalogEntriesOf(catalog);
  const catalogued = catalogEntries.length === 0 ? [] : [blockOf('catalog', catalogEntries)];
  const allowBuilds = allowBuildsOf(share);
  const overrides = overridesOf(share, versions);
  const excluded = blockOf('minimumReleaseAgeExclude', releaseAgeOf(share, versions));
  const releaseAge = `minimumReleaseAge: 2880\n${excluded}`;
  const builds = allowBuilds.length === 0 ? [] : [blockOf('allowBuilds', allowBuilds)];
  const pins = overrides.length === 0 ? [] : [blockOf('overrides', overrides)];
  const blocks = [
    ...listed,
    ...catalogued,
    ...builds,
    releaseAge,
    ...pins,
  ];

  return blocks.join('\n');
};
