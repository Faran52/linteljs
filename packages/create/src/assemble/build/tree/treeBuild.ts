import { basename, posix } from 'node:path';

import {
  isString,
  partition,
  pick,
  zipWith,
} from 'es-toolkit';

import { type Host } from '@config/types';

import { type Answered, type Question } from '@choices/read/manifest/manifestReader';
import { readIfPresent } from '@disk';
import {
  type Plan,
  type PlannedProject,
  type PlannedWorkspace,
} from '@resolve/types';

import {
  NAME_TOKEN,
  type Tree,
  type TreeProject,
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
  mergedShare,
  type Share,
  shareMergeOf,
  shareOf,
  stringOf,
  stringsOf,
  underlaidShare,
} from '../../utils/shareUtils';
import { bannedPatternsWriter } from '../../write/banned-patterns/bannedPatternsWriter';
import { ciWorkflowWriter } from '../../write/ci-workflow/ciWorkflowWriter';
import { localeWriter } from '../../write/locale/localeWriter';
import { standardPathsWriter } from '../../write/standard-paths/standardPathsWriter';
import { picksOf } from '../../write/utils/ruleGroupUtils';

import {
  CATALOG_MANAGERS,
  CHECKER_PATH,
  CI_WORKFLOW_PATH,
  COMMON_ROOT,
  FACTS,
  PROJECT_ROOT,
  RULES_ROOT,
  WORKSPACE_ROOT,
} from './constants';
import { agentWritesOf } from './utils/agentUtils';
import {
  generatedOf,
  managerFilesOf,
  packageJsonOf,
  writeOf,
} from './utils/generatedUtils';
import { isShippedFor } from './utils/pluginUtils';
import { readmeWriteOf } from './utils/readmeUtils';
import {
  overriddenBy,
  rootRecordedOf,
  rootToolingOf,
  type WorkspaceRead,
  workspaceWritesOf,
} from './utils/workspaceUtils';

export type TextReader = (path: string) => Promise<string | null>;

// The project folder, then every folder the answers pick, layers then the shell in read order, and the share folded
// over those.
export interface ProjectSelection {
  name: string;
  dir: string;
  target: string;
  project: Drawn;
  layers: Drawn[];
  shell: Drawn[];
  share: Share;
  answers: Answered;
}

export interface Selection {
  host: PlannedWorkspace;
  questions: readonly Question[];
  workspace: WorkspaceRead | null;
  rules: Drawn;
  record: string;
  projects: ProjectSelection[];
}

// One project's writes at bare paths: the project folder's tooling, for the root, and the rest, under its dir.
interface ProjectBuilt extends ProjectSelection {
  tooling: TreeWrite[];
  own: TreeWrite[];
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
  const asked = questions
    .map(({ key }) => {
      const entry: [string, string[]] = [key, picksOf(answers, key)];

      return entry;
    });
  const answered = Object.entries(answers)
    .map(([key, value]) => {
      const entry: [string, string[]] = [key, [value].flat()];

      return entry;
    });

  return Object.fromEntries([...asked, ...answered]);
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

// A template folder's own tsconfig.json configures the authoring editor, not a project.
const isProjectFile = ({ path }: DrawnFile): boolean => {
  return basename(path) !== 'tsconfig.json';
};

const layerRead = async (
  root: string,
  layer: string,
  given: Given,
  disk: DiskPort,
): Promise<Drawn[]> => {
  const drawn = await layerReader(root, layer, given, disk);

  return drawn
    .map((drawer) => {
      const read: Drawn = {
        ...drawer,
        files: drawer.files.filter(isProjectFile),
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
  const drawn = await layerReader(root, folder, given, disk);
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
const projectRead = async (
  root: string,
  answered: Given,
  agents: readonly string[],
  host: Host,
  disk: DiskPort,
): Promise<Drawn> => {
  const given: Given = {
    ...managerGivenOf(host),
    ...pick(answered, ['typeSafety']),
  };
  const drawn = await managedRead(root, PROJECT_ROOT, given, disk);
  const files = drawn.files
    .filter((file) => {
      return isProjectFile(file) && !file.path.includes('.test.') && isShippedFor(file.path, agents);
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
  const projectDrawn = await drawerReader(root, posix.join(WORKSPACE_ROOT, 'project'), disk);
  const workspace: WorkspaceRead = {
    root: rootDrawn,
    project: projectDrawn,
    common,
  };

  return workspace;
};

/**
 * The shell's shares name its layers and facts; the layers then the shell are listed, in read order. `common`, then the
 * project folder's share or in a monorepo the workspace project's, lies under every tree: its keys and list items lead,
 * a layer or the shell keeps its own scalar, and lists union.
 */
const projectSelectionOf = async (
  root: string,
  questions: readonly Question[],
  host: Host,
  project: PlannedProject,
  workspace: WorkspaceRead | null,
  common: Share,
  disk: DiskPort,
): Promise<ProjectSelection> => {
  const { answers } = project;
  const { target } = answers;

  if (typeof target !== 'string') {
    throw new TypeError('the answers name no target');
  }

  const shell = `shells/${project.shell}`;
  const answered = givenOf(questions, answers);
  const walked = await layerReader(root, shell, answered, disk);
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
  const shellDrawn = await layerReader(root, shell, given, disk);
  const agents = picksOf(answers, 'agents');
  const projectDrawn = await projectRead(root, answered, agents, host, disk);
  const folded = foldedShare([...layers, ...shellDrawn]);
  const projectShare = workspace === null ? projectDrawn.share : workspace.project.share;
  const under = underlaidShare(common, projectShare);
  const share = underlaidShare(under, folded);
  const selection: ProjectSelection = {
    name: project.name,
    dir: project.dir,
    target,
    project: projectDrawn,
    layers,
    shell: shellDrawn,
    share,
    answers,
  };

  return selection;
};

export const selectionOf = async (
  root: string,
  questions: readonly Question[],
  plan: Plan,
  record: string,
  disk: DiskPort = DISK,
): Promise<Selection> => {
  const { workspace: host } = plan;
  const { share: common } = await drawerReader(root, COMMON_ROOT, disk);
  const rules = await drawerReader(root, RULES_ROOT, disk);
  const workspace = host.layout === 'single' ? null : await workspaceRead(root, common, host, disk);
  const reads = plan.projects
    .map(async (project) => {
      return await projectSelectionOf(root, questions, host, project, workspace, common, disk);
    });
  const projects = await Promise.all(reads);
  const selection: Selection = {
    host,
    questions,
    workspace,
    rules,
    record,
    projects,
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
  { nodeVersion }: Host,
  read: TextReader,
): Promise<TreeWrite[]> => {
  const writes = await unplacedOf([project], read);

  return writes
    .map((write) => {
      if (write.path === CHECKER_PATH) {
        const content = bannedPatternsWriter(write.content, typeSafety);

        return writeOf(write.path, content, write.source);
      }

      if (write.path === CI_WORKFLOW_PATH) {
        const content = ciWorkflowWriter(write.content, nodeVersion);

        return writeOf(write.path, content, write.source);
      }

      return write;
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

const standardOf = (writes: readonly TreeWrite[], share: Share, answers: Answered): readonly TreeWrite[] => {
  const { config } = shareOf(share, 'place');

  if (!isString(config)) {
    return writes;
  }

  const standard = posix.join(config, 'standard.ts');
  const agents = picksOf(answers, 'agents');

  return writes
    .map((write) => {
      if (write.path !== standard) {
        return write;
      }

      const content = standardPathsWriter(write.content, agents);

      return writeOf(write.path, content, write.source);
    });
};

const isSource = ({ path }: TreeWrite): boolean => {
  return path.startsWith('src/');
};

// Only layer files are placed, since a project or shell file already sits at its destination.
const projectBuild = async (
  {
    host,
    questions,
    workspace,
  }: Selection,
  project: ProjectSelection,
  read: TextReader,
): Promise<ProjectBuilt> => {
  const {
    name,
    dir,
    layers,
    shell,
    share,
    answers,
  } = project;
  const layerTexts = await textFilesOf(filesOf(layers), read);
  // A shell without layer files may carry no place to parse.
  const placedFiles = layerTexts.length === 0 ? [] : filesPlace(layerTexts, share);
  const placed = zipWith(placedFiles, layerTexts, (file, { text }) => {
    return writeOf(file.path, file.text ?? text, file.source);
  });
  const localised = localisedOf(placed, share, answers);
  const projectWrites = await projectWritesOf(project.project, answers, host, read);
  const [sources, tooling] = partition(projectWrites, isSource);
  const shellWrites = await unplacedOf(shell, read);
  const managerFiles = workspace === null ? managerFilesOf([share], host, [], {}) : [];
  const catalogued = workspace !== null && CATALOG_MANAGERS.includes(host.packageManager);
  const packageShare = workspace === null ? rootRecordedOf(share, share, host) : share;
  const packageFiles = [packageJsonOf(packageShare, host, catalogued), ...managerFiles];
  const generated = generatedOf(share, answers, packageFiles, {
    name,
    dir,
    host,
    questions,
  });
  const built: ProjectBuilt = {
    ...project,
    tooling,
    own: [
      ...standardOf(localised, share, answers),
      ...sources,
      ...shellWrites,
      ...generated,
    ],
  };

  return built;
};

const workspaceBuild = async (
  host: Host,
  workspace: WorkspaceRead,
  projects: readonly ProjectSelection[],
  read: TextReader,
): Promise<TreeWrite[]> => {
  const rootFiles = await unplacedOf([workspace.root], read);

  return workspaceWritesOf(host, workspace, projects, rootFiles);
};

// The name token in the root's files is the workspace's name, and in a project's its own.
const namedOf = (writes: readonly TreeWrite[], name: string): TreeWrite[] => {
  return writes
    .map((write) => {
      const content = write.content.replaceAll(NAME_TOKEN, name);

      return writeOf(write.path, content, write.source);
    });
};

const memberWritesOf = (
  {
    name,
    dir,
    own,
  }: ProjectBuilt,
  projectFiles: readonly TreeWrite[],
): TreeWrite[] => {
  const moved = overriddenBy(own, projectFiles)
    .map((write) => {
      const path = posix.join(dir, write.path);

      return writeOf(path, write.content, write.source);
    });

  return namedOf(moved, name);
};

const treeProjectOf = ({
  dir,
  layers,
  shell,
}: ProjectSelection): TreeProject => {
  const shares = [...layers, ...shell]
    .map(({ name, share }) => {
      const folderRead = {
        source: name,
        share,
      };

      return folderRead;
    });
  const project: TreeProject = {
    dir,
    shares,
  };

  return project;
};

// Every project's own writes under its dir, then the tooling, the workspace's files, the record, the agent files and
// the README at the root.
export const selectionBuild = async (
  selection: Selection,
  read: TextReader = readIfPresent,
): Promise<Tree> => {
  const {
    host,
    questions,
    workspace,
    rules,
    record,
    projects,
  } = selection;
  const builds = projects
    .map(async (project) => {
      return await projectBuild(selection, project, read);
    });
  const built = await Promise.all(builds);
  const workspaceWrites = workspace === null ? [] : await workspaceBuild(host, workspace, projects, read);
  const projectFiles = workspace === null ? [] : await unplacedOf([workspace.project], read);
  const atRoot = overriddenBy(rootToolingOf(built), [
    ...workspaceWrites,
    writeOf('linteljs.config.json', record, 'choices/record/config'),
  ]);
  const members = built
    .flatMap((project) => {
      return memberWritesOf(project, projectFiles);
    });
  const located = [...members, ...namedOf(atRoot, host.name)];
  const ruleTexts = await textFilesOf(rules.files, read);
  const agentWrites = agentWritesOf(projects, host.packageManager, ruleTexts, located);
  const readme = readmeWriteOf(host, questions, projects, located);
  const tree: Tree = {
    writes: [
      ...located,
      ...namedOf(agentWrites, host.name),
      readme,
    ],
    projects: projects.map(treeProjectOf),
  };

  return tree;
};

export const treeBuild = async (
  root: string,
  questions: readonly Question[],
  plan: Plan,
  record: string,
): Promise<Tree> => {
  const selection = await selectionOf(root, questions, plan, record);

  return await selectionBuild(selection);
};
