import { posix } from 'node:path';

import { isString, zipWith } from 'es-toolkit';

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
  type Share,
  shareMergeOf,
  shareOf,
  stringOf,
  stringsOf,
  underlaidShare,
} from '../../utils/shareUtils';
import { eslintConfigWriter } from '../../write/eslint-config/eslintConfigWriter';
import { gitignoreWriter } from '../../write/gitignore/gitignoreWriter';
import { manifestWriter } from '../../write/manifest/manifestWriter';
import { packageJsonWriter } from '../../write/package-json/packageJsonWriter';
import { pnpmWorkspaceWriter } from '../../write/pnpm-workspace/pnpmWorkspaceWriter';
import { providersPathOf, providersWriter } from '../../write/providers/providersWriter';
import { setupTestsWriter } from '../../write/setup-tests/setupTestsWriter';

import {
  COMMON_ROOT,
  FACTS,
  PACKAGE_MANAGER,
  PROJECT_LEFT_OUT,
  PROJECT_ROOT,
  VERSIONS,
} from './constants';

export type TextReader = (path: string) => Promise<string | null>;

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

const projectRead = async (root: string, disk: DiskPort): Promise<Drawn> => {
  const drawn = await drawerReader(root, PROJECT_ROOT, false, disk);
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

const filesOf = (drawn: readonly Drawn[]): DrawnFile[] => {
  return drawn
    .flatMap(({ files }) => {
      return files;
    });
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

// Each generated file past package.json and pnpm-workspace.yaml is written only when a folder shares one of its keys.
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

const generatedOf = (share: Share, answers: Answered): TreeWrite[] => {
  const packageJsonText = packageJsonWriter(share, VERSIONS, PACKAGE_MANAGER);
  const packageJson = writeOf('package.json', packageJsonText, 'assemble/write/package-json');
  const pnpmWorkspaceText = pnpmWorkspaceWriter(share, VERSIONS);
  const pnpmWorkspace = writeOf('pnpm-workspace.yaml', pnpmWorkspaceText, 'assemble/write/pnpm-workspace');
  const keyed = KEYED_WRITERS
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
  const generated = [
    packageJson,
    pnpmWorkspace,
    ...keyed,
    ...manifestsOf(share, answers),
  ];

  return generated;
};

// The shell's shares name its layers and facts; the layers then the shell are listed, in read order. The common share
// lies under every tree: its keys and list items lead, a layer or the shell keeps its own scalar, and lists union.
export const selectionOf = async (
  root: string,
  questions: readonly Question[],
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
  const projectDrawn = await projectRead(root, disk);
  const common = await drawerReader(root, COMMON_ROOT, false, disk);
  const folded = foldedShare([...layers, ...shellDrawn]);
  const share = underlaidShare(common.share, folded);
  const selection: Selection = {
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

// Only layer files are placed, since a project or shell file already sits at its destination. The project name then
// replaces the token in every write, and every write moves under the project's dir.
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
  } = selection;
  const layerTexts = await textFilesOf(filesOf(layers), read);
  // A shell without layer files may carry no place to parse.
  const placedFiles = layerTexts.length === 0 ? [] : filesPlace(layerTexts, share);
  const placed = zipWith(placedFiles, layerTexts, (file, { text }) => {
    return writeOf(file.path, file.text ?? text, file.source);
  });
  const shellTexts = await textFilesOf(filesOf([project, ...shell]), read);
  const unplaced = shellTexts
    .map(({
      path,
      text,
      source,
    }) => {
      return writeOf(path, text, source);
    });
  const writes = [
    ...placed,
    ...unplaced,
    ...generatedOf(share, answers),
  ]
    .map((write) => {
      const content = write.content.replaceAll(NAME_TOKEN, name);
      const path = posix.join(dir, write.path);

      return writeOf(path, content, write.source);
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
  project: PlannedProject,
): Promise<Tree> => {
  const selection = await selectionOf(root, questions, project);

  return await selectionBuild(selection);
};
