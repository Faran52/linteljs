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

// Exclusions take exact versions only, so a single caret, tilde or exact pin gives its lowest version.
const SINGLE_VERSION = /^[~^]?(?<version>\d+\.\d+\.\d+(?:-[\w.]+)?)$/u;

const releaseAgeOf = (share: Share, versions: Readonly<Record<string, string>>): string[] => {
  const excluded = stringsOf(share, 'releaseAgeExclude')
    .toSorted(byName)
    .map((name) => {
      const range = versions[name];

      if (range === undefined) {
        throw new Error(`${name} has no version`);
      }

      const version = SINGLE_VERSION.exec(range)?.groups?.['version'];

      if (version === undefined) {
        throw new Error(`${name} pins ${range}, not a single version`);
      }

      return `${name}@${version}`;
    });
  const entries = ['@linteljs/*', ...excluded];

  return entries
    .map((entry) => {
      return `  - '${entry}'\n`;
    });
};

const blockOf = (key: string, entries: readonly string[]): string => {
  return `${key}:\n${entries.join('')}`;
};

// A single project lists no `packages:`: its file exists for its install settings; an empty block is left out.
export const pnpmWorkspaceWriter = (
  share: Share,
  versions: Readonly<Record<string, string>>,
  packages: readonly string[],
): string => {
  const globs = packages
    .map((glob) => {
      return `  - '${glob}'\n`;
    });
  const listed = globs.length === 0 ? [] : [blockOf('packages', globs)];
  const allowBuilds = allowBuildsOf(share);
  const overrides = overridesOf(share, versions);
  const excluded = blockOf('minimumReleaseAgeExclude', releaseAgeOf(share, versions));
  const releaseAge = `minimumReleaseAge: 2880\n${excluded}`;
  const builds = allowBuilds.length === 0 ? [] : [blockOf('allowBuilds', allowBuilds)];
  const pins = overrides.length === 0 ? [] : [blockOf('overrides', overrides)];
  const blocks = [
    ...listed,
    ...builds,
    releaseAge,
    ...pins,
  ];

  return blocks.join('\n');
};
