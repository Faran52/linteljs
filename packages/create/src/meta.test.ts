import { existsSync, readFileSync } from 'node:fs';
import {
  basename,
  join,
  relative,
} from 'node:path';

import { byName } from '@mocks/byName';
import {
  directoriesIn,
  entriesIn,
  entryNameOf,
  modulesIn,
  sourcesUnder,
  takenFromBarrel,
} from '@mocks/ringShape';
import ts from 'typescript';
import {
  describe,
  expect,
  it,
} from 'vitest';

import { MANAGER_FLOORS } from '@config/constants';
import { QUESTIONS } from '@config/vocabulary';

import { type Ring, RINGS } from './rings';

interface RingShape {
  name: Ring;
  suffixes: Record<string, string>;
  files?: true;
}

interface Subject {
  ring: string;
  group: string;
  name: string;
  path: string;
  entry: string;
}

const srcDir = join(import.meta.dirname);

const SHARED = new Set(['utils']);

// Only the rewrite reads these, by file, so they hold no barrel.
const BARRELLESS = new Set<Ring>([
  'apply',
  'assemble',
  'choices',
  'prompt',
  'reconcile',
  'resolve',
  'verify',
]);

const SHAPES: RingShape[] = [
  {
    name: 'answers',
    suffixes: {},
    files: true,
  },
  {
    name: 'apply',
    suffixes: {
      run: 'Run',
      step: 'Step',
      write: 'Write',
    },
  },
  {
    name: 'assemble',
    suffixes: {
      build: 'Build',
      place: 'Place',
      read: 'Reader',
      write: 'Writer',
    },
  },
  {
    name: 'choices',
    suffixes: {
      check: 'Check',
      errors: 'Error',
      read: 'Reader',
      record: 'Record',
    },
  },
  {
    name: 'config',
    suffixes: {},
    files: true,
  },
  {
    name: 'disk',
    suffixes: { write: 'Writer' },
  },
  {
    name: 'prompt',
    suffixes: {
      ask: 'Ask',
      errors: 'Error',
    },
  },
  {
    name: 'reconcile',
    suffixes: {
      read: 'Reader',
      merge: 'Merge',
      run: 'Run',
      strip: 'Strip',
    },
  },
  {
    name: 'resolve',
    suffixes: { '': 'Resolve' },
  },
  {
    name: 'spawns',
    suffixes: { '': 'Spawn' },
  },
  {
    name: 'terminal',
    suffixes: { '': '' },
  },
  {
    name: 'utils',
    suffixes: {},
    files: true,
  },
  {
    name: 'verify',
    suffixes: {
      check: 'Check',
      run: 'Run',
    },
  },
];

const subjectsIn = (ring: RingShape): Subject[] => {
  const ringDir = join(srcDir, ring.name);

  return Object.entries(ring.suffixes)
    .flatMap(([group, suffix]) => {
      const groupDir = join(ringDir, group);

      return directoriesIn(groupDir)
        .filter((name) => {
          return !SHARED.has(name) && !(group === '' && name in ring.suffixes);
        })
        .map((name) => {
          const subject: Subject = {
            ring: ring.name,
            group,
            name,
            path: join(groupDir, name),
            entry: entryNameOf(name, suffix),
          };
          return subject;
        });
    });
};

const RINGED = SHAPES
  .filter((ring) => {
    return ring.files === undefined;
  });

const packageSources = sourcesUnder(srcDir);

it('holds the same rings as rings.ts', () => {
  const shapeNames = SHAPES
    .map((ring) => {
      return ring.name;
    });

  const sortedRings = [...RINGS]
    .toSorted((left, right) => {
      return left.localeCompare(right, 'en');
    });

  expect(shapeNames).toEqual(sortedRings);
});

const fileRings = SHAPES
  .filter((ring) => {
    return ring.files === true;
  });

describe.each(fileRings)('$name', (ring) => {
  it('holds no subject', () => {
    const ringDir = join(srcDir, ring.name);
    const subjects = directoriesIn(ringDir)
      .filter((name) => {
        return !SHARED.has(name);
      });
    expect(subjects).toEqual([]);
  });
});

const groupedRings = RINGED
  .filter((ring) => {
    return !Object.hasOwn(ring.suffixes, '');
  });

it.each(groupedRings)('gives every group of $name a suffix', (ring) => {
  const ringDir = join(srcDir, ring.name);
  const groups = directoriesIn(ringDir)
    .filter((name) => {
      return !SHARED.has(name);
    })
    .toSorted(byName);
  const suffixed = Object.keys(ring.suffixes)
    .toSorted(byName);

  expect(suffixed).toEqual(groups);
});

describe.each(RINGED)('$name', (ring) => {
  it('holds a subject somewhere, so the assertions below are not vacuous', () => {
    expect(subjectsIn(ring).length).toBeGreaterThan(0);
  });
});

// A ring of files may hold a barrel, as answers/ does.
const barrelRings = SHAPES
  .filter((ring) => {
    const hasBarrel = ring.files === undefined || existsSync(join(srcDir, ring.name, 'index.ts'));

    return !BARRELLESS.has(ring.name) && hasBarrel;
  });

describe.each(barrelRings)('$name barrel', (ring) => {
  const ringDir = join(srcDir, ring.name);

  it('exports nothing the rings outside it never take from it', () => {
    const barrel = readFileSync(join(ringDir, 'index.ts'), 'utf8');
    const exported = [...barrel.matchAll(/(?<=export (?:type )?\{)[^}]*(?=\} from)/gu)]
      .flatMap(([names]) => {
        return names.split(',');
      })
      .map((name) => {
        return name
          .replace('type ', '')
          .trim();
      })
      .filter((name) => {
        return name !== '';
      });

    expect(exported.length).toBeGreaterThan(0);

    const taken = takenFromBarrel(ringDir, ring.name);

    const untaken = exported
      .filter((name) => {
        return !taken.has(name);
      });

    expect(untaken).toEqual([]);
  });
});

const SUBJECTS = RINGED.flatMap(subjectsIn);

describe.each(SUBJECTS)('$ring/$name', ({ path, entry }) => {
  it('holds one entry, named for the directory', () => {
    const entries = entriesIn(path);
    expect(entries).toContain(`${entry}.ts`);
  });

  it('holds no index', () => {
    const entries = entriesIn(path);
    expect(entries).not.toContain('index.ts');
  });

  it('holds nothing but its entry, its constants and a utils directory', () => {
    const allowed = new RegExp(`^(${entry}\\.test\\.ts|${entry}\\.ts|constants\\.ts)$`, 'u');

    const strays = entriesIn(path)
      .filter((file) => {
        return file !== 'utils' && !allowed.test(file);
      });

    expect(strays).toEqual([]);
  });

  it('suffixes every private helper and puts it under utils', () => {
    const misplaced = modulesIn(path)
      .filter((file) => {
        return file.includes('/') && !/^utils\/[a-z][A-Za-z]*Utils(\.test)?\.ts$/u.test(file);
      });

    expect(misplaced).toEqual([]);
  });

  it('keeps every module under its utils private to itself', () => {
    const helpers = modulesIn(path)
      .filter((file) => {
        return file.startsWith('utils/') && !file.endsWith('.test.ts');
      });

    const leaked = helpers
      .filter((helper) => {
        const specifier = `${relative(srcDir, path)}/${helper.replace(/\.ts$/u, '')}`;

        return packageSources
          .some((source) => {
            return !source.startsWith(path) && readFileSync(source, 'utf8').includes(specifier);
          });
      });

    expect(leaked).toEqual([]);
  });
});

it('keeps every module to two constants, so a third is a constants.ts', () => {
  const exempt = new Set([
    'constants.ts',
    'types.ts',
    'index.ts',
    'rings.ts',
  ]);

  const carrying = sourcesUnder(srcDir)
    .filter((path) => {
      const fileName = basename(path);
      return !path.endsWith('.test.ts')
        && !exempt.has(fileName);
    })
    .filter((path) => {
      const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);

      return source.statements
        .filter((statement) => {
          return ts.isVariableStatement(statement) && statement.declarationList.declarations
            .some((declaration) => {
              const { initializer } = declaration;

              return initializer !== undefined
                && !ts.isArrowFunction(initializer)
                && !ts.isFunctionExpression(initializer);
            });
        }).length > 2;
    })
    .map((path) => {
      return relative(srcDir, path);
    });

  expect(carrying).toEqual([]);
});

it('names each question flag once', () => {
  const flags = QUESTIONS
    .flatMap((question) => {
      const named = 'flag' in question ? [question.flag] : [];

      return named;
    });

  const duplicates = flags
    .filter((flag, index) => {
      return flags.indexOf(flag) !== index;
    });

  expect(duplicates).toEqual([]);
});

it('gives every package manager a floor', () => {
  const floored = Object.keys(MANAGER_FLOORS)
    .toSorted(byName);

  const managers = QUESTIONS
    .filter((question) => {
      return question.key === 'packageManager';
    })
    .flatMap((question) => {
      return 'values' in question ? Object.keys(question.values) : [];
    })
    .toSorted(byName);

  expect(floored).toEqual(managers);
});
