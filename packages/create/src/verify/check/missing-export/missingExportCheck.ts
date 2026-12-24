import { isNotNil, memoize } from 'es-toolkit';

import {
  CODE_FILE,
  type Finding,
  type Tree,
} from '../../constants';
import {
  fileAt,
  type Files,
  filesOf,
} from '../utils/fileUtils';
import {
  type Configs,
  configsOf,
  importsTargetsOf,
  targetsOf,
} from '../utils/moduleUtils';

import {
  type Module,
  type ModuleNames,
  moduleNamesOf,
} from './utils/exportUtils';

interface Placed {
  files: Files;
  configs: Configs;
}

// `verify:shells` builds thousands of trees from the same few files.
const readerAt = memoize((path: string) => {
  return memoize((text: string) => {
    return moduleNamesOf({ path, text });
  });
});

const namesOf = ({ path, text }: Module): ModuleNames => {
  const read = readerAt(path);

  return read(text);
};

const placedAt = ({ files, configs }: Placed, path: string, specifier: string): string | undefined => {
  const aliased = targetsOf(configs, path, specifier);
  const mapped = importsTargetsOf(configs, path, specifier);
  const targets = [...aliased, ...mapped];

  return targets
    .map((target) => {
      return fileAt(files, target);
    })
    .find(isNotNil);
};

// A package, a file a generator writes later and a file that is no code count as exporting every name.
const exportsName = (placed: Placed, path: string | undefined, name: string, seen: readonly string[]): boolean => {
  const text = path === undefined ? undefined : placed.files.get(path);

  if (path === undefined || text === undefined || text === '' || !CODE_FILE.test(path)) {
    return true;
  }

  const { exported, starSpecifiers } = namesOf({ path, text });
  const walked = [...seen, path];

  return exported.has(name) || starSpecifiers
    .some((specifier) => {
      const target = placedAt(placed, path, specifier);

      return !seen.includes(path) && exportsName(placed, target, name, walked);
    });
};

// Every name a code file takes from another placed file that the file does not export. Not in `checksRun`: create runs
// that on every project, and this reads with `typescript`, which the published package does not install.
export const missingExportCheck = (tree: Tree): Finding[] => {
  const files = filesOf(tree);
  const placed: Placed = {
    files,
    configs: configsOf(files),
  };
  const entries = [...files];

  return entries
    .filter(([path]) => {
      return CODE_FILE.test(path);
    })
    .flatMap(([path, text]) => {
      const { taken } = namesOf({ path, text });
      const targetOf = memoize((specifier: string) => {
        return placedAt(placed, path, specifier);
      });

      return taken
        .filter(({ specifier, name }) => {
          const target = targetOf(specifier);

          return !exportsName(placed, target, name, []);
        })
        .map(({ specifier, name }) => {
          const finding: Finding = {
            check: 'missing-export',
            path,
            detail: `${name} is not exported by ${specifier}`,
          };

          return finding;
        });
    });
};
