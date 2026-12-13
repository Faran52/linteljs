import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import {
  basename,
  dirname,
  join,
} from 'node:path';

import {
  difference,
  intersection,
  omitBy,
  pickBy,
  xor,
} from 'es-toolkit';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import { parsedAs } from '@utils/objectUtils';

import { filesUnder } from '@disk';

import {
  isShare,
  type Share,
  shareOf,
  stringOf,
  stringsOf,
} from '../../utils/shareUtils';
import { setupFilesOf } from '../../write/setup-tests/setupTestsWriter';
import {
  DISK,
  type DiskPort,
  type Drawn,
} from '../drawer/drawerReader';

import { type Given, layerReader } from './layerReader';

interface Setting {
  key: string;
  folder: string;
}

const TREE: Record<string, string> = {
  'kit/react/base/ui/button/Button.tsx': '',
  'kit/react/base/ui/button/Button.test.tsx': '',
  'kit/react/base/styling/css/ui/button/Button.css': '',
  'kit/react/base/styling/tailwind/ui/button/Button.styles.ts': '',
  'kit/react/form/share.json': '{ "groups": { "libraries": ["react-hook-form", "tanstack-form"] } }',
  'kit/react/form/libraries/apis/contact/contactSchema.ts': '',
  'kit/react/form/server-actions/apis/contact/contactAction.ts': '',
  'kit/react/libraries/zod-off/apis/contact/contactCheck.ts': '',
  'kit/react/libraries/ts-pattern-off/apis/contact/match.ts': '',
  'kit/react/platform/web/public/robots.txt': '',
  'kit/react/platform/native/app.json': '',
  'kit/react/data/fetch/share.json': '{ "dependencies": ["qs"] }',
  'kit/react/e2e/playwright/e2e/home.spec.ts': '',
};

const GIVEN: Given = {
  styling: ['css'],
  form: ['react-hook-form'],
  libraries: ['ts-pattern'],
  data: ['fetch'],
  e2e: [],
  platform: ['web'],
};

const TEMPLATES = join(import.meta.dirname, '../../../../templates');

const SHELLS = join(TEMPLATES, 'shells');

const SHELL = 'vite-react';

const EVERY_VALUE: Given = {
  testing: ['none', 'vitest'],
  e2e: ['none', 'playwright'],
  stories: ['none', 'storybook'],
  libraries: [
    'es-toolkit',
    't3-env',
    'ts-pattern',
    'zod',
  ],
  styling: [
    'css',
    'stylex',
    'tailwind',
  ],
  form: [
    'react-actions',
    'react-hook-form',
    'tanstack-form',
  ],
  router: [
    'react-router',
    'react-router-framework',
    'single-page',
    'tanstack-router',
  ],
  store: [
    'react-state',
    'redux-toolkit',
    'tanstack-store',
    'zustand',
  ],
  data: [
    'fetch',
    'rtk-query',
    'tanstack-query',
  ],
  mocking: ['local', 'msw'],
};

// Several picks at once, so two values of it never exclude each other.
const MULTI = 'libraries';

describe('layerReader', () => {
  let root = '';

  beforeEach(async () => {
    const prefix = join(tmpdir(), 'layer-reader-');

    root = await mkdtemp(prefix);

    const writes = Object.entries(TREE)
      .map(async ([path, text]) => {
        const file = join(root, path);

        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, text, 'utf8');
      });

    await Promise.all(writes);
  });

  afterEach(async () => {
    await rm(root, {
      recursive: true,
      force: true,
    });
  });

  it('reads base and each folder its answers, groups, absences and facts pick, less nested folders', async () => {
    const drawn = await layerReader(root, 'kit/react', GIVEN, true);
    const read = drawn
      .map(({ name, files }) => {
        const paths = files
          .map(({ path }) => {
            return path;
          });

        const entry: [string, string[]] = [name, paths];

        return entry;
      });

    const byName = Object.fromEntries(read);

    expect(byName).toEqual({
      'kit/react': [],
      'kit/react/base': ['ui/button/Button.test.tsx', 'ui/button/Button.tsx'],
      'kit/react/base/styling/css': ['ui/button/Button.css'],
      'kit/react/data/fetch': [],
      'kit/react/form/libraries': ['apis/contact/contactSchema.ts'],
      'kit/react/libraries/zod-off': ['apis/contact/contactCheck.ts'],
      'kit/react/platform/web': ['public/robots.txt'],
    });
  });

  it('carries each folder share and leaves tests out where asked', async () => {
    const drawn = await layerReader(root, 'kit/react', GIVEN, false);
    const base = drawn
      .find(({ name }) => {
        return name === 'kit/react/base';
      });
    const fetch = drawn
      .find(({ name }) => {
        return name === 'kit/react/data/fetch';
      });
    const paths = base?.files
      .map(({ path }) => {
        return path;
      });

    expect(paths).toEqual(['ui/button/Button.tsx']);
    expect(fetch?.share).toEqual({ dependencies: ['qs'] });
  });

  it('refuses a question share that is not an object', async () => {
    await writeFile(join(root, 'kit/react/form/share.json'), '[]', 'utf8');

    const reading = layerReader(root, 'kit/react', GIVEN, true);

    await expect(reading).rejects.toThrow('kit/react/form/share.json is not an object');
  });

  it('reads through the disk port it is given', async () => {
    const asked = new Set<string>();
    const disk: DiskPort = {
      directoriesIn: async (path) => {
        asked.add(path);

        return await DISK.directoriesIn(path);
      },
      filesUnder: async (path) => {
        asked.add(path);

        return await DISK.filesUnder(path);
      },
      readIfPresent: async (path) => {
        asked.add(path);

        return await DISK.readIfPresent(path);
      },
    };

    const drawn = await layerReader(root, 'kit/react', GIVEN, true, disk);
    const plain = await layerReader(root, 'kit/react', GIVEN, true);
    const groups = join(root, 'kit/react/form/share.json');
    const fetchShare = join(root, 'kit/react/data/fetch/share.json');

    expect(drawn).toEqual(plain);
    expect(asked).toContain(join(root, 'kit/react'));
    expect(asked).toContain(groups);
    expect(asked).toContain(fetchShare);
  });
});

describe('layerReader, on the vite-react shell', () => {
  let drawn: Drawn[] = [];
  let root: Share = {};
  let common: Share = {};
  let groups = new Map<string, Share>();

  const readShare = async (path: string): Promise<Share> => {
    const text = await readFile(join(TEMPLATES, path), 'utf8');
    const share = parsedAs(text, isShare);

    if (share === null) {
      throw new Error(`${path} is not an object`);
    }

    return share;
  };

  const groupsIn = async (path: string): Promise<[string, Share]> => {
    const share = await readShare(`shells/${SHELL}/${path}`);
    const served = shareOf(share, 'groups');
    const entry: [string, Share] = [dirname(path), served];

    return entry;
  };

  const servedBy = (question: string, option: string): string[] => {
    const served = groups.get(question);

    const own = [option];

    return served !== undefined && Object.hasOwn(served, option) ? stringsOf(served, option) : own;
  };

  // Each question of a folder's path to the values it is picked for.
  const pickedFor = (folder: string): [string, string[]][] => {
    const segments = folder
      .split('/')
      .slice(1);
    const picked: [string, string[]][] = [];

    for (const [index, segment] of segments.entries()) {
      const option = segments[index + 1];

      if (segment in EVERY_VALUE && option !== undefined) {
        const question = segments
          .slice(0, index + 1)
          .join('/');
        const values = servedBy(question, option);

        picked.push([segment, values]);
      }
    }

    return picked;
  };

  const areTogether = (left: string, right: string): boolean => {
    const others = pickedFor(right);

    return pickedFor(left)
      .every(([question, values]) => {
        return question === MULTI || others
          .every(([other, otherValues]) => {
            return other !== question || intersection(values, otherValues).length > 0;
          });
      });
  };

  const setTwice = (settings: readonly Setting[]): string[] => {
    return settings
      .flatMap(({ key, folder }, index) => {
        return settings
          .slice(index + 1)
          .filter((other) => {
            return other.key === key && areTogether(folder, other.folder);
          })
          .map((other) => {
            return `${key}: ${folder} and ${other.folder}`;
          });
      });
  };

  const settingsOf = (keysOf: (share: Share) => string[]): Setting[] => {
    return drawn
      .flatMap(({ name, share }) => {
        return keysOf(share)
          .map((key) => {
            const setting: Setting = { key, folder: name };

            return setting;
          });
      });
  };

  const keysUnder = (key: string): (share: Share) => string[] => {
    return (share) => {
      const values = shareOf(share, key);

      return Object.keys(values);
    };
  };

  const scalarsIn = (share: Share): string[] => {
    const scalars = pickBy(share, (value) => {
      return !Array.isArray(value) && !isShare(value);
    });

    return Object.keys(scalars);
  };

  const wholeScripts = (share: Share): string[] => {
    const scripts = shareOf(share, 'scripts');

    return scalarsIn(scripts);
  };

  const commandLists = (share: Share): string[] => {
    const scripts = shareOf(share, 'scripts');

    const names = Object.keys(scripts);
    const whole = scalarsIn(scripts);

    return difference(names, whole);
  };

  const eslintOptions = (share: Share): string[] => {
    const options = shareOf(share, 'eslint');
    const single = omitBy(options, (value) => {
      return Array.isArray(value);
    });

    return Object.keys(single);
  };

  const compilerScalars = (share: Share): string[] => {
    const tsconfig = shareOf(share, 'tsconfig');
    const options = shareOf(tsconfig, 'compilerOptions');

    return scalarsIn(options);
  };

  const keyOf = ({ key }: Setting): string => {
    return key;
  };

  const folderNames = (): string[] => {
    return drawn
      .map(({ name }) => {
        return name;
      });
  };

  beforeEach(async () => {
    drawn = await layerReader(SHELLS, SHELL, EVERY_VALUE, true);
    root = await readShare(`shells/${SHELL}/share.json`);
    common = await readShare('common/share.json');

    const paths = await filesUnder(join(SHELLS, SHELL));
    const reads = paths
      .filter((path) => {
        return path.endsWith('/share.json');
      })
      .map(groupsIn);
    const entries = await Promise.all(reads);

    groups = new Map(entries);
  });

  it('reads only keys the share schema names', async () => {
    const schema = await readShare('schemas/share.schema.json');
    const properties = shareOf(schema, 'properties');
    const unnamed = settingsOf(Object.keys)
      .filter(({ key }) => {
        return !Object.hasOwn(properties, key);
      });

    expect(unnamed).toEqual([]);
  });

  it('offers each default, with a folder of its own', () => {
    const defaults = shareOf(root, 'defaults');
    const questions = Object.keys(defaults);
    const picks = questions
      .flatMap((question) => {
        const picked = question === MULTI ? stringsOf(defaults, question) : [stringOf(defaults, question)];

        return picked
          .map((value) => {
            return `${SHELL}/${question}/${value}`;
          });
      });
    const folders = folderNames();
    const missing = difference(picks, folders);
    const unasked = xor(questions, Object.keys(EVERY_VALUE));

    expect(unasked).toEqual([]);
    expect(missing).toEqual([]);
  });

  it('finds a folder for each group, of values its question has', () => {
    const folders = folderNames();
    const unresolved = [...groups]
      .flatMap(([question, served]) => {
        const values = EVERY_VALUE[basename(question)];

        return Object.keys(served)
          .filter((group) => {
            const isOffered = stringsOf(served, group)
              .every((value) => {
                return values?.includes(value) === true;
              });

            return !isOffered || !folders.includes(`${SHELL}/${question}/${group}`);
          })
          .map((group) => {
            return `${question}/${group}`;
          });
      });

    expect(unresolved).toEqual([]);
  });

  it.each([
    ['whole script', wholeScripts],
    ['eslint option', eslintOptions],
    ['tsconfig scalar', compilerScalars],
    ['package field', keysUnder('package')],
  ])('sets no %s twice', (_kind, keysOf) => {
    const settings = settingsOf(keysOf);
    const twice = setTwice(settings);

    expect(settings).not.toEqual([]);
    expect(twice).toEqual([]);
  });

  it('gives a script as a whole or as commands, never both', () => {
    const whole = settingsOf(wholeScripts)
      .map(keyOf);
    const listed = settingsOf(commandLists)
      .map(keyOf);
    const both = intersection(whole, listed);

    expect(listed).not.toEqual([]);
    expect(both).toEqual([]);
  });

  it('defines each script the gate names', () => {
    const gate = stringsOf(root, 'gate');
    const scriptNames = keysUnder('scripts');
    const shellDefined = settingsOf(scriptNames)
      .map(keyOf);
    const commonDefined = scriptNames(common);
    const defined = [...commonDefined, ...shellDefined];
    const missing = difference(gate, defined);

    expect(gate).not.toEqual([]);
    expect(missing).toEqual([]);
  });

  it('places each setup file a share names in the same folder', () => {
    const named = drawn
      .flatMap(({ name, share }) => {
        return setupFilesOf(share)
          .map(({ file }) => {
            return `${name}/__mocks__/${file}`;
          });
      });
    const placed = drawn
      .flatMap(({ name, files }) => {
        return files
          .map(({ path }) => {
            return `${name}/${path}`;
          });
      });
    const missing = difference(named, placed);

    expect(named).not.toEqual([]);
    expect(missing).toEqual([]);
  });
});
