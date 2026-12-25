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

interface CodeFile extends ModuleNames {
  readonly path: string;
}

interface Placed {
  files: Files;
  configs: Configs;
  // By path, less the files a generator writes later.
  code: ReadonlyMap<string | undefined, CodeFile>;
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
const exportsName = (placed: Placed, target: string | undefined, name: string): boolean => {
  const paths = new Set([target]);

  // A Set visits what is added to it on the way, and nothing twice.
  for (const found of paths) {
    const file = placed.code.get(found);

    if (file === undefined || file.exported.has(name)) {
      return true;
    }

    for (const specifier of file.starSpecifiers) {
      const next = placedAt(placed, file.path, specifier);

      paths.add(next);
    }
  }

  return false;
};

// Every name a code file takes from another placed file that the file does not export. Not in `checksRun`: create runs
// that on every project, and this reads with `typescript`, which the published package does not install.
export const missingExportCheck = (tree: Tree): Finding[] => {
  const files = filesOf(tree);
  const read = [...files]
    .filter(([path, text]) => {
      return CODE_FILE.test(path) && text !== '';
    })
    .map(([path, text]) => {
      const entry: [string, CodeFile] = [path, {
        path,
        ...namesOf({ path, text }),
      }];

      return entry;
    });
  const placed: Placed = {
    files,
    configs: configsOf(files),
    code: new Map(read),
  };
  const code = [...placed.code.values()];

  return code
    .flatMap(({ path, taken }) => {
      const targetOf = memoize((specifier: string) => {
        return placedAt(placed, path, specifier);
      });

      return taken
        .filter(({ specifier, name }) => {
          const target = targetOf(specifier);

          return !exportsName(placed, target, name);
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
