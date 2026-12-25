import { isString, mapValues } from 'es-toolkit';

import { parsedAs } from '@utils/objectUtils';

import { VERSIONS } from '@assemble/build/tree/constants';
import {
  isShare,
  type Share,
  type ShareValue,
} from '@assemble/utils/shareUtils';

import { type Change, type World } from '../../types';
import {
  catalogsIn,
  type EntryMove,
  heldRangeOf,
  movedText,
} from '../../utils/catalogUtils';
import { indentedAs } from '../../utils/jsonUtils';
import { contentAfter, worldAfter } from '../../utils/worldUtils';
import { yamlEntriesOf } from '../../utils/yamlUtils';
import { MANIFEST, TYPESCRIPT_FLOOR } from '../standard/constants';
import { isBelow, isDefaultCatalog } from '../utils/moveUtils';

export interface TypescriptPins {
  readonly changes: readonly Change[];
  readonly notices: readonly string[];
}

// The range to write for one a field pins.
type PinMove = (range: string, field: string) => string;

const SETTINGS = 'pnpm-workspace.yaml';

// A pin on every TypeScript, or on those a selector takes; under another package it is that one's own.
const PIN = /^(?:\*\*\/)?typescript(?:@(?:npm:)?(?<selector>.+))?$/u;

const isPinned = (key: string): boolean => {
  const found = PIN.exec(key);
  const selector = found?.groups?.['selector'];
  const isPast = selector === undefined || !isBelow(selector, TYPESCRIPT_FLOOR) || selector.startsWith('>');

  return found !== null && isPast;
};

const movedPins = (pins: ShareValue | undefined, field: string, move: PinMove): Share => {
  if (!isShare(pins)) {
    return {};
  }

  const moved = mapValues(pins, (value, key) => {
    if (!isPinned(key)) {
      return value;
    }

    if (isString(value)) {
      return move(value, field);
    }

    if (!isShare(value)) {
      return value;
    }

    // npm's own spelling for a package that pins some of what it installs too.
    return mapValues(value, (inner, name) => {
      return name === '.' && isString(inner) ? move(inner, field) : inner;
    });
  });
  const [, name = field] = field.split('.');
  const fields: Share = { [name]: moved };

  return fields;
};

const movedManifest = (manifest: Share, move: PinMove): Share => {
  const {
    overrides,
    resolutions,
    pnpm,
  } = manifest;
  const own = isShare(pnpm) ? pnpm : {};
  const settings: Share = {
    ...own,
    ...movedPins(own['overrides'], 'pnpm.overrides', move),
  };
  const moved: Share = {
    ...manifest,
    ...movedPins(overrides, 'overrides', move),
    ...movedPins(resolutions, 'resolutions', move),
    ...(isShare(pnpm) ? { pnpm: settings } : {}),
  };

  return moved;
};

const movedSettings = (text: string, move: PinMove): string => {
  const moves = yamlEntriesOf(text, SETTINGS)
    .flatMap((entry) => {
      const {
        keys: [field, name = ''],
        range,
      } = entry;
      const isMoved = field === 'overrides' && isPinned(name);
      const moved: EntryMove[] = isMoved
        ? [{
            entry,
            to: move(range, field),
          }]
        : [];

      return moved;
    });

  return movedText(text, moves);
};

// `$typescript` is the range the project lists, and `-` leaves the package out.
const isReference = (range: string): boolean => {
  return /^[$-]/u.test(range);
};

// The TypeScript a project's pin installs whatever it lists, undefined where nothing pins one.
export const typescriptPinIn = (world: World): string | undefined => {
  const settings = contentAfter(world, [], SETTINGS);
  const text = contentAfter(world, [], MANIFEST);
  const manifest = parsedAs(text, isShare) ?? {};
  const found: string[] = [];

  const read: PinMove = (range) => {
    found.push(range);

    return range;
  };

  movedSettings(settings, read);
  movedManifest(manifest, read);

  const pin = found
    .find((range) => {
      return !isReference(range);
    });

  const held = heldRangeOf(catalogsIn(world), 'typescript', pin);

  return held ?? (isDefaultCatalog(pin ?? '') ? undefined : pin);
};

const withContent = (changes: readonly Change[], path: string, content: string): Change[] => {
  const isWritten = changes
    .some((change) => {
      return change.path === path;
    });
  const added: Change = {
    kind: 'update',
    path,
    content,
    needsApproval: false,
  };
  const replaced = changes
    .map((change) => {
      const next: Change = change.path === path && change.kind !== 'remove'
        ? {
            ...change,
            content,
          }
        : change;

      return next;
    });

  return isWritten ? replaced : replaced.concat(added);
};

// What pins a TypeScript the setup refuses takes ours, since the install would leave the range the project lists aside.
export const typescriptPinsRun = (
  world: World,
  changes: readonly Change[],
  isRefused: (range: string) => boolean,
): TypescriptPins => {
  const { typescript: ours = '' } = VERSIONS;
  const manifest = contentAfter(world, changes, MANIFEST);
  const settings = contentAfter(world, changes, SETTINGS);
  const catalogs = catalogsIn(worldAfter(world, changes));
  const lines: string[] = [];

  const moveIn = (path: string): PinMove => {
    return (range, field) => {
      // The default catalog may lack it.
      const held = heldRangeOf(catalogs, 'typescript', range) ?? range.replace(/^catalog:(?:default)?$/u, '');

      if (isReference(range) || !isRefused(held)) {
        return range;
      }

      lines.push(`\n    ${path} ${field}: ${range} -> ${ours}`);

      return ours;
    };
  };

  const parsed = parsedAs(manifest, isShare) ?? {};
  const pinned = movedManifest(parsed, moveIn(MANIFEST));
  const pinnedText = indentedAs(manifest, pinned);
  const isManifestMoved = lines.length > 0;
  const pinnedSettings = movedSettings(settings, moveIn(SETTINGS));
  const own = isManifestMoved ? withContent(changes, MANIFEST, pinnedText) : changes;
  const all = pinnedSettings === settings ? own : withContent(own, SETTINGS, pinnedSettings);
  const notice = 'linteljs requires TypeScript 6, and these pins would install another whatever package.json lists, so '
    + `they move too:${lines.join('')}`;
  const pins: TypescriptPins = {
    changes: all,
    notices: lines.length === 0 ? [] : [notice],
  };

  return pins;
};
