import { textOf } from '@utils/contentUtils';

import { type TreeWrite } from '../../../verify/constants';
import { isOneOf } from '../../utils/patternUtils';
import { ESLINT_CONFIG_PEERS } from '../dependencies/constants';

import {
  BESIDE,
  COMMANDS,
  CONFIGS,
  IMPORT,
  MODULES,
  PACKAGE,
  PACKAGES_OF,
  STRING,
} from './constants';

// A file of a run, by what it is written with.
type WrittenFile = Pick<TreeWrite, 'path' | 'content'>;

export const textsIn = (content: string, pattern: RegExp): string[] => {
  const matches = [...content.matchAll(pattern)];

  return matches
    .map(({ groups }) => {
      return groups?.['text'];
    })
    .filter((text) => {
      return text !== undefined;
    });
};

const wordsIn = (command: string): string[] => {
  return command
    .split(/[^\w@/.-]+/u)
    .map((word) => {
      return PACKAGES_OF.get(word) ?? word;
    });
};

// A path from the root names none.
export const packagesOf = (texts: readonly string[]): string[] => {
  return texts
    .flatMap((text) => {
      return PACKAGE.exec(text) ?? [];
    });
};

// `types` names a type root by the name its package takes under `@types/`.
const configNamesOf = ({ path, content }: WrittenFile): string[] => {
  const strings = textsIn(textOf(content), STRING);
  const names = packagesOf(strings);
  const typed = names
    .flatMap((name) => {
      const pair = [name, `@types/${name}`];

      return pair;
    });

  return path.startsWith('tsconfig.') ? typed : names;
};

const namesIn = (write: WrittenFile): string[] => {
  const { path, content } = write;
  const text = textOf(content);
  const configured = isOneOf(path, CONFIGS) ? configNamesOf(write) : [];
  const imports = textsIn(text, IMPORT);
  const imported = isOneOf(path, MODULES) ? packagesOf(imports) : [];
  const run = isOneOf(path, COMMANDS) ? wordsIn(text) : [];
  // The config names a layer, and the layer loads its plugin.
  const isLint = path === 'eslint.config.ts';
  const linted = isLint ? ESLINT_CONFIG_PEERS : [];
  const names = [
    ...configured,
    ...imported,
    ...run,
    ...linted,
  ];

  return names;
};

const withBeside = (names: readonly string[]): ReadonlySet<string> => {
  const needed = new Set(names);

  // A Set visits what is added to it on the way.
  for (const name of needed) {
    for (const beside of BESIDE.get(name) ?? []) {
      needed.add(beside);
    }
  }

  return needed;
};

// The packages one file cannot do without, by name.
export const fileNeedsOf = (file: WrittenFile): ReadonlySet<string> => {
  const names = namesIn(file);

  return withBeside(names);
};

// The packages one script cannot do without, by name.
export const scriptNeedsOf = (command: string): ReadonlySet<string> => {
  const names = wordsIn(command);

  return withBeside(names);
};

// The packages the files and the scripts a run writes, and those the user chose, cannot do without, by name.
export const needsRun = (
  writes: readonly WrittenFile[],
  scripts: readonly string[],
  chosen: readonly string[] = [],
): ReadonlySet<string> => {
  const named = writes.flatMap(namesIn);
  const run = scripts.flatMap(wordsIn);

  return withBeside([
    ...named,
    ...run,
    ...chosen,
  ]);
};
