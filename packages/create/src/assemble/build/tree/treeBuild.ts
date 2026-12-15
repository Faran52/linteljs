import { posix } from 'node:path';

import { isString, zipWith } from 'es-toolkit';

import { type Host } from '@config/types';

import { type Answered, type Question } from '@choices/read/manifest/manifestReader';
import { readIfPresent } from '@disk';
import { type PlannedProject } from '@resolve/types';

import {
  NAME_TOKEN,
  type Tree,
  type TreeWrite,
} from '../../../verify/constants';
import { filesPlace, type TextFile } from '../../place/files/filesPlace';
import {
  DISK,
  type DiskPort,
  drawerReader,
  type Drawn,
  type DrawnFile,
} from '../../read/drawer/drawerReader';
import { type Given, layerReader } from '../../read/layer/layerReader';
import {
  catalogOf,
  hostRecordedOf,
  mergedShare,
  type Share,
  shareMergeOf,
  shareOf,
  stringOf,
  stringsOf,
  underlaidShare,
  workspacesCataloguedOf,
} from '../../utils/shareUtils';
import { bunfigWriter } from '../../write/bunfig/bunfigWriter';
import { eslintConfigWriter } from '../../write/eslint-config/eslintConfigWriter';
import { gitignoreWriter } from '../../write/gitignore/gitignoreWriter';
import { manifestWriter } from '../../write/manifest/manifestWriter';
import { packageJsonWriter } from '../../write/package-json/packageJsonWriter';
import { pnpmWorkspaceWriter } from '../../write/pnpm-workspace/pnpmWorkspaceWriter';
import { providersPathOf, providersWriter } from '../../write/providers/providersWriter';
import { setupTestsWriter } from '../../write/setup-tests/setupTestsWriter';
import { yarnrcWriter } from '../../write/yarnrc/yarnrcWriter';

import {
  CATALOG_MANAGERS,
  COMMON_ROOT,
  FACTS,
  PROJECT_LEFT_OUT,
  PROJECT_ROOT,
  VERSIONS,
  WORKSPACE_GLOBS,
  WORKSPACE_ROOT,
} from './constants';

export type TextReader = (path: string) => Promise<string | null>;

// What a monorepo writes at the workspace root and into the project's dir, and the share the root .gitignore reads.
export interface WorkspaceRead {
  root: Drawn;
  project: Drawn;
  common: Share;
}

// The project folder, then every folder the answers pick, layers then the shell in read order, and the share folded
// over those.
export interface Selection {
  name: string;
  dir: string;
  target: string;
  project: Drawn;
  layers: Drawn[];
  shell: Drawn[];
  share: Share;
  answers: Answered;
  host: Host;
  workspace: WorkspaceRead | null;
}

interface KeyedWriter {
  keys: string[];
  path: string
    | ((share: Share) => string);
  source: string;
  writer: (share: Share) => string;
}

// A clash stays for verify's share-clash check to report, so the left value is kept.
const foldedShare = (drawn: readonly Drawn[]): Share => {
  return drawn
    .reduce<Share>((folded, { share }) => {
      return shareMergeOf(folded, share).merged;
    }, {});
};

// An unanswered question still marks its folders, so its `-off` folder is picked and the rest skipped.
const givenOf = (questions: readonly Question[], answers: Answered): Given => {
  const unanswered = questions
    .map(({ key }) => {
      const entry: [string, string[]] = [key, []];

      return entry;
    });
  const answered = Object.entries(answers)
    .map(([key, value]) => {
      const entry: [string, string[]] = [key, [value].flat()];

      return entry;
    });

  return Object.fromEntries([...unanswered, ...answered]);
};

const factsOf = (share: Share): Given => {
  const entries = FACTS
    .filter((fact) => {
      return Object.hasOwn(share, fact);
    })
    .map((fact) => {
      const entry: [string, string[]] = [fact, [stringOf(share, fact)]];

      return entry;
    });

  return Object.fromEntries(entries);
};

const textFilesOf = async (files: readonly DrawnFile[], read: TextReader): Promise<TextFile[]> => {
  const reads = files
    .map(async (file) => {
      const text = await read(file.source);

      if (text === null) {
        throw new Error(`${file.source} is gone`);
      }

      const textFile: TextFile = {
        ...file,
        text,
      };

      return textFile;
    });

  return await Promise.all(reads);
};

// A layer root's tsconfig.json configures the authoring editor, not a project.
const layerRead = async (
  root: string,
  layer: string,
  given: Given,
  withTests: boolean,
  disk: DiskPort,
): Promise<Drawn[]> => {
  const drawn = await layerReader(root, layer, given, withTests, disk);

  return drawn
    .map((drawer) => {
      const files = drawer.name === layer
        ? drawer.files
            .filter(({ path }) => {
              return path !== 'tsconfig.json';
            })
        : drawer.files;
      const read: Drawn = {
        ...drawer,
        files,
      };

      return read;
    });
};

const filesOf = (drawn: readonly Drawn[]): DrawnFile[] => {
  return drawn
    .flatMap(({ files }) => {
      return files;
    });
};

// A folder keyed only on the package manager reads as one drawer: its files, and its share over its manager folder's.
const managedRead = async (root: string, folder: string, host: Host, disk: DiskPort): Promise<Drawn> => {
  const given: Given = { packageManager: [host.packageManager] };
  const drawn = await layerReader(root, folder, given, false, disk);
  const share = drawn
    .map(({ share: folderShare }) => {
      return folderShare;
    })
    .reduce(mergedShare, {});
  const managed: Drawn = {
    name: folder,
    files: filesOf(drawn),
    share,
  };

  return managed;
};

const projectRead = async (root: string, host: Host, disk: DiskPort): Promise<Drawn> => {
  const drawn = await managedRead(root, PROJECT_ROOT, host, disk);
  const files = drawn.files
    .filter(({ path }) => {
      return !PROJECT_LEFT_OUT
        .some((pattern) => {
          return pattern.test(path);
        });
    });
  const project: Drawn = {
    ...drawn,
    files,
  };

  return project;
};

const workspaceRead = async (root: string, common: Share, host: Host, disk: DiskPort): Promise<WorkspaceRead> => {
  const rootDrawn = await managedRead(root, posix.join(WORKSPACE_ROOT, 'root'), host, disk);
  const projectDrawn = await drawerReader(root, posix.join(WORKSPACE_ROOT, 'project'), false, disk);
  const workspace: WorkspaceRead = {
    root: rootDrawn,
    project: projectDrawn,
    common,
  };

  return workspace;
};

const writeOf = (path: string, content: string, source: string): TreeWrite => {
  const write: TreeWrite = {
    path,
    content,
    source,
  };

  return write;
};

const eslintConfigOf = (share: Share): string => {
  const options = shareOf(share, 'eslint');

  return eslintConfigWriter(options);
};

// Each generated file past package.json and the manager's files is written only when a folder shares one of its keys.
const KEYED_WRITERS: KeyedWriter[] = [
  {
    keys: ['eslint'],
    path: 'eslint.config.ts',
    source: 'assemble/write/eslint-config',
    writer: eslintConfigOf,
  },
  {
    keys: ['gitignore'],
    path: '.gitignore',
    source: 'assemble/write/gitignore',
    writer: gitignoreWriter,
  },
  {
    keys: ['providers'],
    path: providersPathOf,
    source: 'assemble/write/providers',
    writer: providersWriter,
  },
  {
    keys: ['setupFiles'],
    path: '__mocks__/setupTests.ts',
    source: 'assemble/write/setup-tests',
    writer: setupTestsWriter,
  },
];

// The recorded browsers are the full list, the answered browser first.
const browsersOf = (answers: Answered): string[] => {
  const { browsers } = answers;

  if (browsers === undefined) {
    throw new TypeError('the answers name no browsers');
  }

  const listed = [browsers].flat();

  return listed;
};

const manifestsOf = (share: Share, answers: Answered): TreeWrite[] => {
  if (!Object.hasOwn(share, 'manifest')) {
    const none: TreeWrite[] = [];

    return none;
  }

  const browsers = browsersOf(answers);

  return manifestWriter(share, browsers)
    .map(({ path, content }) => {
      return writeOf(path, content, 'assemble/write/manifest');
    });
};

const packageJsonOf = (share: Share, host: Host, catalogued: boolean): TreeWrite => {
  const text = packageJsonWriter(share, VERSIONS, host.packageManager, catalogued);

  return writeOf('package.json', text, 'assemble/write/package-json');
};

const keyedOf = (share: Share): TreeWrite[] => {
  return KEYED_WRITERS
    .filter(({ keys }) => {
      return keys
        .some((key) => {
          return Object.hasOwn(share, key);
        });
    })
    .map(({
      path,
      source,
      writer,
    }) => {
      const content = writer(share);
      const target = isString(path) ? path : path(share);

      return writeOf(target, content, source);
    });
};

// The first share is the project's; npm reads no file of its own.
const managerFilesOf = (
  shares: readonly [Share, ...Share[]],
  host: Host,
  packages: readonly string[],
  catalog: Readonly<Record<string, string>>,
): TreeWrite[] => {
  const [share] = shares;

  if (host.packageManager === 'pnpm') {
    const text = pnpmWorkspaceWriter(share, VERSIONS, packages, catalog);

    const pnpmWorkspace = [writeOf('pnpm-workspace.yaml', text, 'assemble/write/pnpm-workspace')];

    return pnpmWorkspace;
  }

  if (host.packageManager === 'yarn') {
    const text = yarnrcWriter(shares, host.packageManagerVersion);

    const yarnrc = [writeOf('.yarnrc.yml', text, 'assemble/write/yarnrc')];

    return yarnrc;
  }

  if (host.packageManager === 'bun') {
    const text = bunfigWriter(share, VERSIONS);

    const bunfig = [writeOf('bunfig.toml', text, 'assemble/write/bunfig')];

    return bunfig;
  }

  return [];
};

const generatedOf = (share: Share, answers: Answered, packageFiles: readonly TreeWrite[]): TreeWrite[] => {
  const generated = [
    ...packageFiles,
    ...keyedOf(share),
    ...manifestsOf(share, answers),
  ];

  return generated;
};

/**
 * The shell's shares name its layers and facts; the layers then the shell are listed, in read order. The common share,
 * then the project folder's or in a monorepo the workspace project's, lies under every tree: its keys and list items
 * lead, a layer or the shell keeps its own scalar, and lists union.
 */
export const selectionOf = async (
  root: string,
  questions: readonly Question[],
  host: Host,
  project: PlannedProject,
  disk: DiskPort = DISK,
): Promise<Selection> => {
  const { answers } = project;
  const { target } = answers;

  if (typeof target !== 'string') {
    throw new TypeError('the answers name no target');
  }

  const shell = `shells/${project.shell}`;
  const withTests = answers.testing !== 'none';
  const answered = givenOf(questions, answers);
  const walked = await layerReader(root, shell, answered, withTests, disk);
  const shellShare = foldedShare(walked);
  const given: Given = {
    ...answered,
    ...factsOf(shellShare),
  };
  const layerReads = stringsOf(shellShare, 'layers')
    .map(async (layer) => {
      return await layerRead(root, layer, given, withTests, disk);
    });
  const perLayer = await Promise.all(layerReads);
  const layers = perLayer.flat();
  const shellDrawn = await layerReader(root, shell, given, withTests, disk);
  const projectDrawn = await projectRead(root, host, disk);
  const common = await drawerReader(root, COMMON_ROOT, false, disk);
  const folded = foldedShare([...layers, ...shellDrawn]);
  const workspace = project.dir === '.' ? null : await workspaceRead(root, common.share, host, disk);
  const projectShare = workspace === null ? projectDrawn.share : workspace.project.share;
  const under = underlaidShare(common.share, projectShare);
  const share = underlaidShare(under, folded);
  const selection: Selection = {
    name: project.name,
    dir: project.dir,
    target,
    project: projectDrawn,
    layers,
    shell: shellDrawn,
    share,
    answers,
    host,
    workspace,
  };

  return selection;
};

const unplacedOf = async (drawn: readonly Drawn[], read: TextReader): Promise<TreeWrite[]> => {
  const texts = await textFilesOf(filesOf(drawn), read);

  return texts
    .map(({
      path,
      text,
      source,
    }) => {
      return writeOf(path, text, source);
    });
};

const pathsOf = (writes: readonly TreeWrite[]): Set<string> => {
  const paths = writes
    .map(({ path }) => {
      return path;
    });

  return new Set(paths);
};

// Each override takes the place of the write at its path.
const overriddenBy = (writes: readonly TreeWrite[], overrides: readonly TreeWrite[]): TreeWrite[] => {
  const overridden = pathsOf(overrides);
  const kept = writes
    .filter(({ path }) => {
      return !overridden.has(path);
    });

  const replaced = [...kept, ...overrides];

  return replaced;
};

const rootGitignoreOf = (common: Share): TreeWrite[] => {
  if (!Object.hasOwn(common, 'gitignore')) {
    const none: TreeWrite[] = [];

    return none;
  }

  const text = gitignoreWriter(common);
  const gitignore = [writeOf('.gitignore', text, 'assemble/write/gitignore')];

  return gitignore;
};

// The project folder's tooling, the manager's files and the files generated from the root share (the workspace root's
// and the project folder's) go to the root at bare paths, the project's src/ and every other write under its dir.
const workspaceWritesOf = async (
  workspace: WorkspaceRead,
  dir: string,
  writes: readonly TreeWrite[],
  project: Drawn,
  share: Share,
  host: Host,
  read: TextReader,
): Promise<TreeWrite[]> => {
  const sources = project.files
    .map(({ source }) => {
      return source;
    });
  const projectSources = new Set(sources);

  const isRoot = ({ path, source }: TreeWrite): boolean => {
    return projectSources.has(source) && !path.startsWith('src/');
  };

  const rootFiles = await unplacedOf([workspace.root], read);
  const projectFiles = await unplacedOf([workspace.project], read);
  const rootGitignore = rootGitignoreOf(workspace.common);
  const rootShare = mergedShare(workspace.root.share, project.share);
  const catalogued = CATALOG_MANAGERS.includes(host.packageManager);
  const catalog = catalogOf([share, rootShare], VERSIONS);
  const rootPackageShare = host.packageManager === 'bun' ? workspacesCataloguedOf(rootShare, catalog) : rootShare;
  const recordedRootShare = hostRecordedOf(rootPackageShare, host);
  const rootGenerated = [
    packageJsonOf(recordedRootShare, host, catalogued),
    ...managerFilesOf([share, rootShare], host, WORKSPACE_GLOBS, catalog),
    ...keyedOf(rootShare),
  ];
  const rootWrites = writes.filter(isRoot);
  const projectWrites = writes
    .filter((write) => {
      return !isRoot(write);
    });
  const atRoot = overriddenBy(rootWrites, [
    ...rootFiles,
    ...rootGitignore,
    ...rootGenerated,
  ]);
  const inProject = overriddenBy(projectWrites, projectFiles)
    .map((write) => {
      const path = posix.join(dir, write.path);

      return writeOf(path, write.content, write.source);
    });
  const located = [...atRoot, ...inProject];

  return located;
};

// Only layer files are placed, since a project or shell file already sits at its destination. The project name then
// replaces the token in every write, and every write moves under the project's dir, save a monorepo's root writes.
export const selectionBuild = async (
  selection: Selection,
  read: TextReader = readIfPresent,
): Promise<Tree> => {
  const {
    name,
    dir,
    project,
    layers,
    shell,
    share,
    answers,
    host,
    workspace,
  } = selection;
  const layerTexts = await textFilesOf(filesOf(layers), read);
  // A shell without layer files may carry no place to parse.
  const placedFiles = layerTexts.length === 0 ? [] : filesPlace(layerTexts, share);
  const placed = zipWith(placedFiles, layerTexts, (file, { text }) => {
    return writeOf(file.path, file.text ?? text, file.source);
  });
  const unplaced = await unplacedOf([project, ...shell], read);
  const managerFiles = workspace === null ? managerFilesOf([share], host, [], {}) : [];
  const catalogued = workspace !== null && CATALOG_MANAGERS.includes(host.packageManager);
  const packageShare = workspace === null ? hostRecordedOf(share, host) : share;
  const packageFiles = [packageJsonOf(packageShare, host, catalogued), ...managerFiles];
  const generated = generatedOf(share, answers, packageFiles);
  const built = [
    ...placed,
    ...unplaced,
    ...generated,
  ];
  const located = workspace === null
    ? built
        .map((write) => {
          const path = posix.join(dir, write.path);

          return writeOf(path, write.content, write.source);
        })
    : await workspaceWritesOf(workspace, dir, built, project, share, host, read);
  const writes = located
    .map((write) => {
      const content = write.content.replaceAll(NAME_TOKEN, name);

      return writeOf(write.path, content, write.source);
    });
  const shares = [...layers, ...shell]
    .map(({ name, share: folderShare }) => {
      const folderRead = {
        source: name,
        share: folderShare,
      };

      return folderRead;
    });
  const tree: Tree = {
    writes,
    shares,
  };

  return tree;
};

export const treeBuild = async (
  root: string,
  questions: readonly Question[],
  host: Host,
  project: PlannedProject,
): Promise<Tree> => {
  const selection = await selectionOf(root, questions, host, project);

  return await selectionBuild(selection);
};
