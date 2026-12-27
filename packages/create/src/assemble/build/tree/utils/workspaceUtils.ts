import { posix } from 'node:path';

import { isEqual, pick } from 'es-toolkit';

import { type PlannedWorkspace } from '@resolve/types';

import {
  NAME_TOKEN,
  SCRIPTS_TOKEN,
  type TreeWrite,
} from '../../../../verify/constants';
import { type Drawn } from '../../../read/drawer/drawerReader';
import { installRecordedOf, installShareOf } from '../../../utils/installUtils';
import {
  catalogOf,
  hostRecordedOf,
  mergedShare,
  type Share,
  stringsOf,
  workspacesCataloguedOf,
} from '../../../utils/shareUtils';
import { INLANG_PLUGIN } from '../../../write/inlang-settings/constants';
import {
  CATALOG_MANAGERS,
  VERSIONS,
  WORKSPACE_GLOBS,
} from '../constants';

import {
  keyedOf,
  managerFilesOf,
  packageJsonOf,
  rewrittenOf,
} from './generatedUtils';

// What is written at the workspace root, whose share is the project's own where it sits there, and into each project's
// dir.
export interface WorkspaceRead {
  root: Drawn;
  project: Drawn;
}

// The project folder as one project reads it, and that project's folded share.
interface WorkspaceProject {
  project: Drawn;
  share: Share;
}

interface ProjectTooling {
  name: string;
  tooling: readonly TreeWrite[];
}

interface HeldWrite {
  name: string;
  write: TreeWrite;
}

interface Shared {
  share: Share;
}

const pathsOf = (writes: readonly TreeWrite[]): Set<string> => {
  const paths = writes
    .map(({ path }) => {
      return path;
    });

  return new Set(paths);
};

// The way from a project's directory to the root's scripts.
export const scriptsFrom = (dir: string): string => {
  const toRoot = posix.relative(dir, '');

  return posix.join(toRoot, 'scripts');
};

// The name token in the root's files is the workspace's name, and in a project's its own; a package.json keeps the
// scope.
export const namedOf = (
  writes: readonly TreeWrite[],
  name: string,
  packageName = name,
  scripts = 'scripts',
): TreeWrite[] => {
  return writes
    .map((write) => {
      const isManifest = posix.basename(write.path) === 'package.json';

      return rewrittenOf(write, (text) => {
        return text
          .replaceAll(NAME_TOKEN, isManifest ? packageName : name)
          .replaceAll(SCRIPTS_TOKEN, scripts);
      });
    });
};

// Each override takes the place of the write at its path.
export const overriddenBy = (writes: readonly TreeWrite[], overrides: readonly TreeWrite[]): TreeWrite[] => {
  const overridden = pathsOf(overrides);
  const kept = writes
    .filter(({ path }) => {
      return !overridden.has(path);
    });

  const replaced = [...kept, ...overrides];

  return replaced;
};

// The project folder's tooling, written at the root once for every project; one path at two texts has no owner.
export const rootToolingOf = (projects: readonly ProjectTooling[]): TreeWrite[] => {
  const held = new Map<string, HeldWrite>();

  for (const { name, tooling } of projects) {
    for (const write of tooling) {
      const earlier = held.get(write.path);

      if (earlier === undefined) {
        held.set(write.path, {
          name,
          write,
        });
      }
      else if (!isEqual(earlier.write.content, write.content)) {
        throw new Error(`${earlier.name} and ${name} each write their own ${write.path} at the root`);
      }
    }
  }

  const heldWrites = [...held.values()];

  return heldWrites
    .map(({ write }) => {
      return write;
    });
};

// Inlang reads its plugin by path from the workspace root, so a project that lists it installs it there too.
const inlangShareOf = (shares: readonly Share[]): Share => {
  const isListed = shares
    .some((share) => {
      return stringsOf(share, 'devDependencies').includes(INLANG_PLUGIN);
    });

  if (!isListed) {
    return {};
  }

  const inlang = { devDependencies: [INLANG_PLUGIN] };

  return inlang;
};

// One version of a package for the whole workspace: what one shell pins, as Expo pins React, every project installs.
export const withSharedPins = <T extends Shared>(projects: readonly T[]): T[] => {
  const pins = projects
    .map(({ share }) => {
      return pick(share, ['versions']);
    })
    .reduce(mergedShare, {});

  return projects
    .map((project) => {
      const pinned: T = {
        ...project,
        share: {
          ...project.share,
          ...pins,
        },
      };

      return pinned;
    });
};

// A catalog serves several packages, so a single repo states its versions in package.json.
export const isCatalogued = ({ isMonorepo, packageManager }: PlannedWorkspace): boolean => {
  return isMonorepo && CATALOG_MANAGERS.includes(packageManager);
};

// The workspace root's files, the manager's, and those generated from the root share: the workspace root's and the
// project folder's.
export const workspaceWritesOf = (
  host: PlannedWorkspace,
  { root }: WorkspaceRead,
  projects: readonly WorkspaceProject[],
  rootFiles: readonly TreeWrite[],
): TreeWrite[] => {
  // A single repo's project share is the root's.
  const members = host.isMonorepo ? projects : [];
  const shares = members
    .map(({ share }) => {
      return share;
    });
  const installedShare = mergedShare(root.share, inlangShareOf(shares));
  const rootShare = projects
    .map(({ project }) => {
      return project.share;
    })
    .reduce(mergedShare, installedShare);
  const everyShare = [...shares, rootShare];
  const catalogued = isCatalogued(host);
  const catalog = catalogued ? catalogOf(everyShare, VERSIONS) : {};
  const isBunCatalogued = catalogued && host.packageManager === 'bun';
  const rootPackageShare = isBunCatalogued ? workspacesCataloguedOf(rootShare, catalog) : rootShare;
  const hostRecorded = hostRecordedOf(rootPackageShare, host);
  const recordedRootShare = installRecordedOf(hostRecorded, installShareOf(everyShare), VERSIONS, host.packageManager);
  const globs = host.isMonorepo ? WORKSPACE_GLOBS : [];
  const workspaceWrites = [
    ...rootFiles,
    packageJsonOf(recordedRootShare, host, catalogued),
    ...managerFilesOf(everyShare, host, globs, catalog),
    ...keyedOf(rootShare),
  ];

  return workspaceWrites;
};
