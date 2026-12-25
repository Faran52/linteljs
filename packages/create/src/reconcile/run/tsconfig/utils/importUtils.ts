import { posix } from 'node:path';

import { textOf } from '@utils/contentUtils';

import { type Share } from '@assemble/utils/shareUtils';

import { type Compiled } from '../../../types';
import { textsIn } from '../../needs/needsRun';
import {
  ASSET,
  DECLARATION,
  DECLARED_MODULE,
  NAMESPACE_IMPORT,
  RELATIVE_IMPORT,
  SCRIPT_OR_TYPED,
  SCRIPT_SOURCE,
  SIDE_EFFECT_IMPORT,
  SOURCE_ENDS,
  TYPED,
  VITE_CLIENT,
  VITE_STYLES,
  VITE_TYPES,
} from '../constants';

import { type Configs, isInput } from './inputUtils';
import { foldersOf } from './outsideUtils';

export type Sources = Compiled['sources'];

interface EmittedInput {
  readonly compiled: Compiled;
  readonly configs: Configs;
  readonly tracked: readonly string[];
}

// The file a relative import reads, as TypeScript looks for it.
const importedBy = (path: string, name: string, files: ReadonlySet<string>): string | undefined => {
  const target = posix.join(posix.dirname(path), name);
  const bare = target.replace(SCRIPT_SOURCE, '');
  const ended = SOURCE_ENDS
    .flatMap((end) => {
      const ends = [
        `${bare}${end}`,
        `${target}${end}`,
        posix.join(target, `index${end}`),
      ];

      return ends;
    });
  const candidates = [target, ...ended];

  return candidates
    .find((candidate) => {
      return files.has(candidate);
    });
};

// The files TypeScript 5 laid the output out by: what the config takes in and what that imports.
const emittedOf = (path: string, options: Share, input: EmittedInput): string[] => {
  const {
    compiled: { sources },
    configs,
    tracked,
  } = input;
  const {
    allowJs,
    checkJs,
    resolveJsonModule,
  } = options;
  const isScripted = allowJs === true || (checkJs === true && allowJs !== false);
  const files = new Set(tracked);

  const compiles = isScripted ? SCRIPT_OR_TYPED : TYPED;

  const isCompiled = (file: string): boolean => {
    return sources.has(file) && compiles.test(file) && !DECLARATION.test(file);
  };

  const inputs = [...sources.keys()]
    .filter((file) => {
      return isInput(configs, path, file) && isCompiled(file);
    });
  const reached = new Set(inputs);

  // A Set visits what is added to it on the way.
  for (const file of reached) {
    const text = textOf(sources.get(file));
    const found = textsIn(text, RELATIVE_IMPORT)
      .map((name) => {
        return importedBy(file, name, files);
      })
      .filter((imported) => {
        return imported !== undefined;
      });

    for (const imported of found) {
      const isData = resolveJsonModule === true && imported.endsWith('.json');

      if (isData || isCompiled(imported)) {
        reached.add(imported);
      }
    }
  }

  const emitted = [...reached];

  return emitted;
};

// The folder that holds them all, from the project root, undefined where a config compiles nothing.
export const sourceRootOf = (path: string, options: Share, input: EmittedInput): string | undefined => {
  const files = emittedOf(path, options, input);
  const [first] = files;

  if (first === undefined) {
    return undefined;
  }

  const common = foldersOf(first)
    .findLast((folder) => {
      return files
        .every((file) => {
          return file.startsWith(`${folder}/`);
        });
    });

  return common ?? '.';
};

// Whether the project imports, for its effect alone, a file this config finds no declaration of.
export const isUndeclared = (configs: Configs, path: string, options: Share, sources: Sources): boolean => {
  const files = new Set(sources.keys());
  const all = [...sources];
  const declaring = all
    .filter(([file]) => {
      return isInput(configs, path, file);
    })
    .map(([, text]) => {
      return text;
    });
  const { types } = options;
  const isTyped = Array.isArray(types) && types.includes(VITE_CLIENT);
  const isVite = isTyped || declaring
    .some((text) => {
      return VITE_TYPES.test(text);
    });
  const ends = declaring
    .flatMap((text) => {
      return textsIn(text, DECLARED_MODULE);
    });

  return all
    .some(([file, text]) => {
      const names = textsIn(text, SIDE_EFFECT_IMPORT);

      return names
        .some((name) => {
          const isFound = name.startsWith('.') ? importedBy(file, name, files) !== undefined : !ASSET.test(name);
          const isDeclared = (isVite && VITE_STYLES.test(name)) || ends
            .some((end) => {
              return name.endsWith(end);
            });

          return !isFound && !isDeclared;
        });
    });
};

// The files that call a whole package they import, which works on a CommonJS one that is a function.
export const callersOf = (sources: Sources): string[] => {
  const all = [...sources];

  return all
    .filter(([, text]) => {
      const names = textsIn(text, NAMESPACE_IMPORT);

      return names
        .some((name) => {
          const call = new RegExp(String.raw`(?<![.\w$])${name}\s*\(`);

          return call.test(text);
        });
    })
    .map(([path]) => {
      return path;
    });
};
