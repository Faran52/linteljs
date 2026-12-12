import { zipWith } from 'es-toolkit';

import { type Answered, type Question } from '@choices/read/manifest/manifestReader';
import { shellOf } from '@choices/utils/shellUtils';
import { readIfPresent } from '@disk';
import { VERSIONS } from '@emitters/constants';

import {
  NAME_TOKEN,
  type Tree,
  type TreeWrite,
} from '../../../verify/constants';
import { filesPlace, type TextFile } from '../../place/files/filesPlace';
import { type Drawn, type DrawnFile } from '../../read/drawer/drawerReader';
import { type Given, layerReader } from '../../read/layer/layerReader';
import {
  type Share,
  shareMergeOf,
  stringOf,
  stringsOf,
} from '../../utils/shareUtils';
import { packageJsonWriter } from '../../write/package-json/packageJsonWriter';

import { FACTS, PACKAGE_MANAGER } from './constants';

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

const textFilesOf = async (files: readonly DrawnFile[]): Promise<TextFile[]> => {
  const reads = files
    .map(async (file) => {
      const text = await readIfPresent(file.source);

      if (text === null) {
        throw new Error(`${file.source} is gone`);
      }

      const read: TextFile = {
        ...file,
        text,
      };

      return read;
    });

  return await Promise.all(reads);
};

// A layer root's tsconfig.json configures the authoring editor, not a project.
const layerRead = async (root: string, layer: string, given: Given, withTests: boolean): Promise<Drawn[]> => {
  const drawn = await layerReader(root, layer, given, withTests);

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

const writeOf = (path: string, content: string, source: string): TreeWrite => {
  const write: TreeWrite = {
    path,
    content,
    source,
  };

  return write;
};

// The shell's shares name its layers and facts; the layers then the shell are read, and only layer files are placed,
// since a shell file already sits at its destination. The project name then replaces the token in every write.
export const treeBuild = async (
  root: string,
  questions: readonly Question[],
  answers: Answered,
  projectName: string,
): Promise<Tree> => {
  const { target } = answers;

  if (typeof target !== 'string') {
    throw new TypeError('the answers name no target');
  }

  const shell = `shells/${shellOf(questions, target)}`;
  const withTests = answers.testing !== 'none';
  const answered = givenOf(questions, answers);
  const walked = await layerReader(root, shell, answered, withTests);
  const shellShare = foldedShare(walked);
  const given: Given = {
    ...answered,
    ...factsOf(shellShare),
  };
  const layerReads = stringsOf(shellShare, 'layers')
    .map(async (layer) => {
      return await layerRead(root, layer, given, withTests);
    });
  const perLayer = await Promise.all(layerReads);
  const layerDrawn = perLayer.flat();
  const shellDrawn = await layerReader(root, shell, given, withTests);
  const drawn = [...layerDrawn, ...shellDrawn];
  const merged = foldedShare(drawn);
  const layerTexts = await textFilesOf(filesOf(layerDrawn));
  // A shell without layer files may carry no place to parse.
  const placedFiles = layerTexts.length === 0 ? [] : filesPlace(layerTexts, merged);
  const placed = zipWith(placedFiles, layerTexts, (file, { text }) => {
    return writeOf(file.path, file.text ?? text, file.source);
  });
  const shellTexts = await textFilesOf(filesOf(shellDrawn));
  const unplaced = shellTexts
    .map(({
      path,
      text,
      source,
    }) => {
      return writeOf(path, text, source);
    });
  const packageJson = writeOf(
    'package.json',
    packageJsonWriter(merged, VERSIONS, PACKAGE_MANAGER),
    'assemble/write/package-json',
  );
  const writes = [
    ...placed,
    ...unplaced,
    packageJson,
  ]
    .map((write) => {
      const content = write.content.replaceAll(NAME_TOKEN, projectName);

      return writeOf(write.path, content, write.source);
    });
  const shares = drawn
    .map(({ name, share }) => {
      const read = {
        source: name,
        share,
      };

      return read;
    });
  const tree: Tree = {
    writes,
    shares,
  };

  return tree;
};
