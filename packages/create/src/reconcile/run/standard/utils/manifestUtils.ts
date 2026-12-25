import {
  isEqual,
  isString,
  mapValues,
} from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import { serializedPackageJson } from '@assemble/utils/packageJsonUtils';
import {
  isShare,
  type Share,
  type ShareValue,
} from '@assemble/utils/shareUtils';

import { type TreeWrite } from '../../../../verify/constants';
import {
  filledWith,
  jsonObjectOf,
  objectAt,
} from '../../../utils/jsonUtils';
import { needsRun } from '../../needs/needsRun';
import {
  isAskedStep,
  isBehind,
  isOpenTypescript,
  stepOf,
  versionOf,
} from '../../utils/moveUtils';
import {
  HUSKY_FLOOR,
  MANIFEST,
  RELEASED_WITH,
  STARTER_FIELDS,
} from '../constants';

import {
  commandsOf,
  entriesWhere,
  runnableOf,
  scriptsOver,
  withoutHuskyInstall,
} from './scriptUtils';

export interface StandardFiles {
  // Those the run writes, or finds as it would write them.
  written: readonly TreeWrite[];
  // The project's own at the paths a run leaves alone.
  own: readonly TreeWrite[];
  // The starter paths the project does not have.
  missing: readonly string[];
  // The packages of the answers the user gave.
  named: readonly string[];
  // The packages of the project's own its source imports, which a merge would drop.
  imported: readonly string[];
  // Whether a package may cross a major, or go down.
  isMoved: (name: string) => boolean;
  // The project's own scripts that change, as they would read.
  builds: Readonly<Record<string, string>>;
}

const isKept = (held: ShareValue | undefined, range: ShareValue | undefined, isMoved: boolean): held is string => {
  return !isMoved && isString(held) && isString(range) && isAskedStep(held, range);
};

// The project's range, unless ours is ahead of it or holds it back.
const settledRange = (held: ShareValue | undefined, range: ShareValue, isMoved: boolean): ShareValue => {
  if (!isString(held) || !isString(range)) {
    return range;
  }

  return isKept(held, range, isMoved) || stepOf(held, range) === 'none' ? held : range;
};

// The range that goes with the one the project keeps of the package `name` is released with, null where that one needs
// no such package.
const ledRange = (
  name: string,
  held: Share,
  listed: Share,
  isMoved: StandardFiles['isMoved'],
): string | null | undefined => {
  const release = RELEASED_WITH.get(name);

  if (release === undefined) {
    return undefined;
  }

  const {
    lead,
    since,
    isMajorAlone = false,
    isNeededBefore = true,
  } = release;
  const { [lead]: led } = held;
  const isLeadMoved = isMoved(lead);

  if (!isKept(led, listed[lead], isLeadMoved)) {
    return undefined;
  }

  if (since !== undefined && isBehind(led, since)) {
    return isNeededBefore ? undefined : null;
  }

  const major = Number.parseInt(versionOf(led), 10);

  return isMajorAlone ? `^${String(major)}.0.0` : led;
};

const settledRanges = (held: Share, listed: Share, isMoved: StandardFiles['isMoved']): Share => {
  const settled = mapValues(listed, (range, name) => {
    const { [name]: own } = held;
    const isTaken = isMoved(name);

    if (isTaken && isString(own) && isOpenTypescript(name, own)) {
      return range;
    }

    const led = own === undefined ? ledRange(name, held, listed, isMoved) : undefined;

    return led === undefined ? settledRange(own, range, isTaken) : led;
  });

  return entriesWhere(settled, (_name, range) => {
    return range !== null;
  });
};

const settledField = (key: string, held: ShareValue | undefined, value: ShareValue): ShareValue => {
  if (held === undefined || Array.isArray(value)) {
    return value;
  }

  return key !== 'engines' && isShare(held) && isShare(value) ? filledWith(held, value) : held;
};

/**
 * The package.json without what only a starter needs, over the project's own: a package goes in for a file or a script
 * of this run, or for an answer the user gave, in the field that lists it already, and one the project's own files or
 * scripts name stays.
 */
export const standardManifestOf = (write: TreeWrite, current: string | null, files: StandardFiles): TreeWrite => {
  const manifest = jsonObjectOf(textOf(write.content), MANIFEST);
  const own = current === null ? {} : jsonObjectOf(current, MANIFEST);
  const ownScripts: Share = {
    ...objectAt(own, 'scripts', MANIFEST),
    ...files.builds,
  };
  const ownRuntime = objectAt(own, 'dependencies', MANIFEST);
  const ownDevelopment = objectAt(own, 'devDependencies', MANIFEST);
  const runtime = objectAt(manifest, 'dependencies', MANIFEST);
  const development = objectAt(manifest, 'devDependencies', MANIFEST);
  const treeScripts = objectAt(manifest, 'scripts', MANIFEST);
  const runnable = runnableOf(treeScripts, files.missing);
  const held: Share = {
    ...ownDevelopment,
    ...ownRuntime,
  };
  const listed: Share = {
    ...runtime,
    ...development,
  };
  const offered = settledRanges(held, listed, files.isMoved);
  const { husky } = offered;
  const isInstalledByOurs = isString(husky) && !isBehind(husky, HUSKY_FLOOR);
  const scripts = scriptsOver(isInstalledByOurs ? withoutHuskyInstall(ownScripts) : ownScripts, runnable);
  const untouched = entriesWhere(ownScripts, (name) => {
    return !Object.hasOwn(scripts, name);
  });
  const asked = needsRun(files.written, commandsOf(scripts), files.named);
  const ownNeeded = needsRun(files.own, commandsOf(untouched));
  // One the project has moves with what it is released with.
  const followers = [...RELEASED_WITH]
    .filter(([name, { lead }]) => {
      return Object.hasOwn(held, name) && asked.has(lead);
    })
    .map(([name]) => {
      return name;
    });
  const needed = new Set([...asked, ...followers]);

  const isRuntime = (name: string): boolean => {
    const isAdded = Object.hasOwn(runtime, name) && !Object.hasOwn(ownDevelopment, name);

    return isAdded || Object.hasOwn(ownRuntime, name);
  };

  const isOwnNeeded = (name: string): boolean => {
    return ownNeeded.has(name) || files.imported.includes(name);
  };

  const kept = entriesWhere(ownDevelopment, isOwnNeeded);
  const keptRuntime = entriesWhere(ownRuntime, (name) => {
    return files.imported.includes(name);
  });
  const added = entriesWhere(offered, (name) => {
    return needed.has(name) && !isRuntime(name);
  });
  const sections: Share = {
    scripts: filledWith(scripts, files.builds),
    dependencies: {
      ...keptRuntime,
      ...entriesWhere(offered, (name) => {
        return needed.has(name) && isRuntime(name);
      }),
    },
    devDependencies: {
      ...kept,
      ...added,
    },
  };
  const filled = entriesWhere(sections, (_name, section) => {
    return !isEqual(section, {});
  });
  const fields = entriesWhere(manifest, (key) => {
    return !STARTER_FIELDS.includes(key) && !Object.hasOwn(sections, key);
  });
  const settled = mapValues(fields, (value, key) => {
    return settledField(key, own[key], value);
  });
  const standard: TreeWrite = {
    ...write,
    content: serializedPackageJson({
      ...settled,
      ...filled,
    }),
  };

  return standard;
};
