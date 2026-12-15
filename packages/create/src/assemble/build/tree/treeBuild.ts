import { posix } from 'node:path';

import {
  isString,
  pick,
  zipWith,
} from 'es-toolkit';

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
import { bannedPatternsWriter } from '../../write/banned-patterns/bannedPatternsWriter';
import { gitignoreWriter } from '../../write/gitignore/gitignoreWriter';
import { localeWriter } from '../../write/locale/localeWriter';
import { ruleReferencesWriter } from '../../write/rule-references/ruleReferencesWriter';
import { picksOf, type RuleProject } from '../../write/utils/ruleGroupUtils';

import {
  CATALOG_MANAGERS,
  CHECKER_PATH,
  COMMON_ROOT,
  FACTS,
  PROJECT_LEFT_OUT,
  PROJECT_ROOT,
  RULES_ROOT,
  VERSIONS,
  WORKSPACE_GLOBS,
  WORKSPACE_ROOT,
} from './constants';
import {
  generatedOf,
  keyedOf,
  managerFilesOf,
  packageJsonOf,
  writeOf,
} from './utils/generatedUtils';
import { overriddenBy } from './utils/workspaceUtils';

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
  questions: readonly Question[];
  host: Host;
  workspace: WorkspaceRead | null;
  rules: Drawn;
  record: string;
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
  disk: DiskPort,
): Promise<Drawn[]> => {
  const drawn = await layerReader(root, layer, given, true, disk);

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

const managerGivenOf = ({ packageManager }: Host): Given => {
  const given: Given = { packageManager: [packageManager] };

  return given;
};

// A folder and the value folders `given` picks read as one drawer: its files, and its share over theirs.
const managedRead = async (root: string, folder: string, given: Given, disk: DiskPort): Promise<Drawn> => {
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

// Not every answer: `plugins` is a question too, and the project's plugins/ folder would read as its values.
const projectRead = async (root: string, answered: Given, host: Host, disk: DiskPort): Promise<Drawn> => {
  const given: Given = {
    ...managerGivenOf(host),
    ...pick(answered, ['typeSafety']),
  };
  const drawn = await managedRead(root, PROJECT_ROOT, given, disk);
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
  const given = managerGivenOf(host);
  const rootDrawn = await managedRead(root, posix.join(WORKSPACE_ROOT, 'root'), given, disk);
  const projectDrawn = await drawerReader(root, posix.join(WORKSPACE_ROOT, 'project'), false, disk);
  const workspace: WorkspaceRead = {
    root: rootDrawn,
    project: projectDrawn,
    common,
  };

  return workspace;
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
  record: string,
  project: PlannedProject,
  disk: DiskPort = DISK,
): Promise<Selection> => {
  const { answers } = project;
  const { target } = answers;

  if (typeof target !== 'string') {
    throw new TypeError('the answers name no target');
  }

  const shell = `shells/${project.shell}`;
  const answered = givenOf(questions, answers);
  const walked = await layerReader(root, shell, answered, true, disk);
  const shellShare = foldedShare(walked);
  const given: Given = {
    ...answered,
    ...factsOf(shellShare),
  };
  const layerReads = stringsOf(shellShare, 'layers')
    .map(async (layer) => {
      return await layerRead(root, layer, given, disk);
    });
  const perLayer = await Promise.all(layerReads);
  const layers = perLayer.flat();
  const shellDrawn = await layerReader(root, shell, given, true, disk);
  const projectDrawn = await projectRead(root, answered, host, disk);
  const common = await drawerReader(root, COMMON_ROOT, false, disk);
  const rules = await drawerReader(root, RULES_ROOT, false, disk);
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
    questions,
    host,
    workspace,
    rules,
    record,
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

const projectWritesOf = async (
  project: Drawn,
  { typeSafety }: Answered,
  read: TextReader,
): Promise<TreeWrite[]> => {
  const writes = await unplacedOf([project], read);

  return writes
    .map((write) => {
      if (write.path !== CHECKER_PATH) {
        return write;
      }

      const content = bannedPatternsWriter(write.content, typeSafety);

      return writeOf(write.path, content, write.source);
    });
};

const localisedOf = (writes: readonly TreeWrite[], share: Share, { mocking }: Answered): readonly TreeWrite[] => {
  const { i18n } = shareOf(share, 'place');

  if (!isString(i18n)) {
    return writes;
  }

  const locales = posix.join(i18n, 'locales/');

  return writes
    .map((write) => {
      if (!write.path.startsWith(locales)) {
        return write;
      }

      const content = localeWriter(write.content, mocking);

      return writeOf(write.path, content, write.source);
    });
};

// The rules the plugin's skill points to, which only an agent reads.
const ruleReferencesOf = async (rules: Drawn, project: RuleProject, read: TextReader): Promise<TreeWrite[]> => {
  if (picksOf(project.answers, 'agents').length === 0) {
    const none: TreeWrite[] = [];

    return none;
  }

  const texts = await textFilesOf(rules.files, read);
  const fragments = texts
    .map(({ path, text }) => {
      const entry: [string, string] = [path, text];

      return entry;
    });

  const references = ruleReferencesWriter([project], new Map(fragments));

  return references
    .map(({ path, content }) => {
      return writeOf(path, content, 'assemble/write/rule-references');
    });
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
  workspaceWrites: readonly TreeWrite[],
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
    ...workspaceWrites,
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
    questions,
    host,
    workspace,
    rules,
    record,
  } = selection;
  const layerTexts = await textFilesOf(filesOf(layers), read);
  // A shell without layer files may carry no place to parse.
  const placedFiles = layerTexts.length === 0 ? [] : filesPlace(layerTexts, share);
  const placed = zipWith(placedFiles, layerTexts, (file, { text }) => {
    return writeOf(file.path, file.text ?? text, file.source);
  });
  const projectWrites = await projectWritesOf(project, answers, read);
  const shellWrites = await unplacedOf(shell, read);
  const managerFiles = workspace === null ? managerFilesOf([share], host, [], {}) : [];
  const catalogued = workspace !== null && CATALOG_MANAGERS.includes(host.packageManager);
  const packageShare = workspace === null ? hostRecordedOf(share, host) : share;
  const packageFiles = [packageJsonOf(packageShare, host, catalogued), ...managerFiles];
  const generated = generatedOf(share, answers, packageFiles, {
    name,
    dir,
    host,
    questions,
  });
  const ruleProject: RuleProject = {
    name,
    dir,
    answers,
  };
  const references = await ruleReferencesOf(rules, ruleProject, read);
  const workspaceWrites = [writeOf('linteljs.config.json', record, 'choices/record/config'), ...references];
  const built = [
    ...localisedOf(placed, share, answers),
    ...projectWrites,
    ...shellWrites,
    ...generated,
  ];
  const located = workspace === null
    ? [...built, ...workspaceWrites]
        .map((write) => {
          const path = posix.join(dir, write.path);

          return writeOf(path, write.content, write.source);
        })
    : await workspaceWritesOf(workspace, dir, built, project, share, host, workspaceWrites, read);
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
    dir,
    writes,
    shares,
  };

  return tree;
};

export const treeBuild = async (
  root: string,
  questions: readonly Question[],
  host: Host,
  record: string,
  project: PlannedProject,
): Promise<Tree> => {
  const selection = await selectionOf(root, questions, host, record, project);

  return await selectionBuild(selection);
};
