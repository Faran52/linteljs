import { posix } from 'node:path';

import { isEqual, pick } from 'es-toolkit';

import { type Host } from '@config/types';

import { NAME_TOKEN, type TreeWrite } from '../../../../verify/constants';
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

// What a monorepo writes at the workspace root and into each project's dir, and the share the root .gitignore reads.
export interface WorkspaceRead {
  root: Drawn;
  project: Drawn;
  common: Share;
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

// The name token in the root's files is the workspace's name, and in a project's its own; a package.json may scope it.
export const namedOf = (writes: readonly TreeWrite[], name: string, packageName = name): TreeWrite[] => {
  return writes
    .map((write) => {
      const isManifest = posix.basename(write.path) === 'package.json';

      return rewrittenOf(write, (text) => {
        return text.replaceAll(NAME_TOKEN, isManifest ? packageName : name);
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

// The package.json at the install root: the host and the install settings of the projects' share.
export const rootRecordedOf = (rootShare: Share, installShare: Share, host: Host): Share => {
  const hostRecorded = hostRecordedOf(rootShare, host);

  return installRecordedOf(hostRecorded, installShare, VERSIONS, host.packageManager);
};

// The workspace root's files, the manager's, and those generated from the root share: the workspace root's and the
// project folder's.
export const workspaceWritesOf = (
  host: Host,
  { root, common }: WorkspaceRead,
  projects: readonly WorkspaceProject[],
  rootFiles: readonly TreeWrite[],
): TreeWrite[] => {
  const shares = projects
    .map(({ share }) => {
      return share;
    });
  const ignoredShare = mergedShare(pick(common, ['gitignore']), root.share);
  const installedShare = mergedShare(ignoredShare, inlangShareOf(shares));
  const rootShare = projects
    .map(({ project }) => {
      return project.share;
    })
    .reduce(mergedShare, installedShare);
  const catalogued = CATALOG_MANAGERS.includes(host.packageManager);
  const catalog = catalogOf([...shares, rootShare], VERSIONS);
  const rootPackageShare = host.packageManager === 'bun' ? workspacesCataloguedOf(rootShare, catalog) : rootShare;
  const recordedRootShare = rootRecordedOf(rootPackageShare, installShareOf(shares), host);
  const workspaceWrites = [
    ...rootFiles,
    packageJsonOf(recordedRootShare, host, catalogued),
    ...managerFilesOf([...shares, rootShare], host, WORKSPACE_GLOBS, catalog),
    ...keyedOf(rootShare),
  ];

  return workspaceWrites;
};
