import { isEqual } from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import { type Tree } from '../../../verify/constants';
import { isOneOf } from '../../utils/patternUtils';
import { type Sources } from '../../utils/sourceUtils';

import {
  CODE,
  GATED_CONFIGS,
  SOURCE_FOLDER,
  SOURCE_GLOB,
  STYLED,
} from './constants';

const COVERED_BY = 'lint:types, lint:css and the coverage look in src/';

const isCode = (path: string): boolean => {
  return CODE.test(path);
};

const isStyle = (path: string): boolean => {
  return path.endsWith('.css');
};

// As it reads in a script of the package.json, quoted where a shell would take it apart.
const argumentOf = (path: string): string => {
  return /^[\w./@-]+$/u.test(path) ? path : `\\"${path}\\"`;
};

const folderGlobOf = (folders: readonly string[]): string => {
  const [first = SOURCE_FOLDER, ...others] = folders;

  return others.length === 0 ? first : `{${folders.join(',')}}`;
};

// The gates of the package.json: arguments of the banned-pattern check, globs of Stylelint.
const manifestOver = (content: string, { folders, files }: Sources): string => {
  const styles = files
    .filter(isStyle)
    .map((path) => {
      return ` \\"${path}\\"`;
    });
  const code = files.filter(isCode);
  const scanned = [...folders, ...code]
    .map(argumentOf)
    .join(' ');
  const glob = `${folderGlobOf(folders)}/**/*.`;

  return content
    .replaceAll('checkBannedPatterns.ts src"', () => {
      return `checkBannedPatterns.ts ${scanned}"`;
    })
    .replaceAll(/\\"src\/\*\*\/\*\.(?<endings>[^"\\]+)\\"/gu, (_glob, endings: string) => {
      return `\\"${glob}${endings}\\"${styles.join('')}`;
    });
};

// The coverage list of a test config, and the paths it leaves out, which keep their place under another root.
const configOver = (content: string, { folders, files }: Sources): string => {
  const code = files
    .filter(isCode)
    .map((path) => {
      return `, '${path}'`;
    });
  const glob = `${folderGlobOf(folders)}/**/*.`;
  const included = content
    .replace(/'src\/\*\*\/\*\.(?<endings>[^']+)'/u, (_glob, endings: string) => {
      return `'${glob}${endings}'${code.join('')}`;
    });

  const isKept = folders.length === 0 || folders.includes(SOURCE_FOLDER);

  return isKept ? included : included.replaceAll(/'(?<not>!?)src\//gu, '\'$<not>');
};

const isWhole = ({ folders, files }: Sources): boolean => {
  const isEmpty = folders.length === 0 && files.length === 0;
  const isCreated = isEqual(folders, [SOURCE_FOLDER]) && files.length === 0;

  return isEmpty || isCreated;
};

// Ours gate `src/`: a project that keeps its source elsewhere has every gate look there.
export const sourceRun = (tree: Tree, sources: Sources): Tree => {
  if (isWhole(sources)) {
    return tree;
  }

  const writes = tree.writes
    .map((write) => {
      const { path } = write;
      const text = textOf(write.content);

      if (path === 'package.json') {
        const manifest = {
          ...write,
          content: manifestOver(text, sources),
        };

        return manifest;
      }

      const isConfig = isOneOf(path, GATED_CONFIGS) && text.includes(SOURCE_GLOB);
      const config = {
        ...write,
        content: configOver(text, sources),
      };

      return isConfig ? config : write;
    });
  const sourced: Tree = {
    ...tree,
    writes,
  };

  return sourced;
};

// A gate passes over an empty folder, so the run says which one would.
export const emptyGatesOf = (tree: Tree, paths: readonly string[], sources: Sources): string[] => {
  const { folders, files } = sources;

  if (folders.length === 0 && files.length === 0) {
    const unsourced = [`${COVERED_BY}, and this project has no source file yet: they check nothing until it does.`];

    return unsourced;
  }

  const isStyled = paths
    .some((path) => {
      const isHeld = folders
        .some((folder) => {
          return path.startsWith(`${folder}/`);
        });

      return STYLED.test(path) && (isHeld || files.includes(path));
    });
  const isGated = tree.writes
    .some(({ path, content }) => {
      return path === 'package.json' && textOf(content).includes('"lint:css"');
    });
  const places = [...folders, ...files].join(', ');
  const notice = 'lint:css checks nothing yet: there is no stylesheet where this project keeps its source '
    + `(${places}).`;

  const notices = isGated && !isStyled ? [notice] : [];

  return notices;
};
