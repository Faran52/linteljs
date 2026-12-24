import { isString } from 'es-toolkit';

import { RUN_PREFIX } from '@config/constants';
import { type PackageManager } from '@config/types';

import { NAME_TOKEN } from '../../../verify/constants';
import { serializedPackageJson } from '../../utils/packageJsonUtils';
import {
  pinnedVersionsOf,
  type Share,
  shareOf,
  stringsOf,
} from '../../utils/shareUtils';

// Yarn 2+ runs no `prepare` on install, only `postinstall`, in a workspace's members too.
const scriptNameOf = (key: string, manager: PackageManager): string => {
  return manager === 'yarn' && key === 'prepare' ? 'postinstall' : key;
};

// A list holds one script's commands from several folders, already in folder order.
const scriptsOf = (share: Share, manager: PackageManager): Record<string, string> => {
  const scripts = shareOf(share, 'scripts');
  const entries = Object.entries(scripts)
    .map(([key, value]) => {
      const name = scriptNameOf(key, manager);

      if (isString(value)) {
        const entry: [string, string] = [name, value];

        return entry;
      }

      if (!Array.isArray(value) || !value.every(isString)) {
        throw new Error(`script ${key} must be a string or a list of strings`);
      }

      const entry: [string, string] = [name, value.join(' && ')];

      return entry;
    });

  return Object.fromEntries(entries);
};

// The gate names the project defines, each run through the manager.
const checkOf = (share: Share, scripts: Record<string, string>, manager: PackageManager): Record<string, string> => {
  const gates = stringsOf(share, 'gate')
    .filter((name) => {
      return Object.hasOwn(scripts, name);
    });

  if (gates.length === 0) {
    return {};
  }

  const check = gates
    .map((name) => {
      return `${RUN_PREFIX[manager]} ${name}`;
    })
    .join(' && ');
  const written = { check };

  return written;
};

const rangesOf = (
  share: Share,
  key: string,
  versions: Readonly<Record<string, string>>,
  catalogued: boolean,
): Record<string, string> => {
  const pins = pinnedVersionsOf(share);
  const entries = stringsOf(share, key)
    .toSorted((left, right) => {
      return left.localeCompare(right);
    })
    .map((name) => {
      const pin = pins[name];
      const version = pin ?? versions[name];

      if (version === undefined) {
        throw new Error(`${name} has no version`);
      }

      const entry: [string, string] = [name, catalogued && pin === undefined ? 'catalog:' : version];

      return entry;
    });

  return Object.fromEntries(entries);
};

// The name is the token the tree's name step replaces; an empty section is left out. A catalogued package names each
// version its share does not pin through its workspace's catalog.
export const packageJsonWriter = (
  share: Share,
  versions: Readonly<Record<string, string>>,
  manager: PackageManager,
  catalogued: boolean,
): string => {
  const scripts = scriptsOf(share, manager);
  const sections = Object.entries({
    scripts: {
      ...scripts,
      ...checkOf(share, scripts, manager),
    },
    dependencies: rangesOf(share, 'dependencies', versions, catalogued),
    devDependencies: rangesOf(share, 'devDependencies', versions, catalogued),
  })
    .filter(([, section]) => {
      return Object.keys(section).length > 0;
    });

  return serializedPackageJson({
    name: NAME_TOKEN,
    ...shareOf(share, 'package'),
    ...Object.fromEntries(sections),
  });
};
