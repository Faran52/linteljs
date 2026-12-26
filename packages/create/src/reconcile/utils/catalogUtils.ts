import {
  isNil,
  isString,
  sortBy,
  uniqBy,
} from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import { type ShareValue } from '@assemble/utils/shareUtils';

import { type Ranges } from '../run/utils/moveUtils';
import { type RangeEntry, type World } from '../types';

import { jsonEntriesOf } from './jsonUtils';
import { yamlEntriesOf } from './yamlUtils';

// One package's version in a catalog.
export interface CatalogEntry extends RangeEntry {
  readonly path: string;
  readonly catalog: string;
  readonly name: string;
}

export interface EntryMove {
  readonly entry: RangeEntry;
  readonly to: string;
}

const DEFAULT = 'default';

// A package.json may still hold one for Bun that pnpm and Yarn never read, so theirs come last and win.
const CATALOG_FILES = [
  'package.json',
  'pnpm-workspace.yaml',
  '.yarnrc.yml',
];

export const catalogEntriesIn = (text: string, path: string): CatalogEntry[] => {
  const isJson = path.endsWith('.json');
  const entries = isJson ? jsonEntriesOf(text) : yamlEntriesOf(text, path);

  return entries
    .flatMap((entry) => {
      const { keys } = entry;
      // Bun reads them beside its workspace globs too.
      const [field, ...rest] = isJson && keys[0] === 'workspaces' ? keys.slice(1) : keys;
      const [catalog, name] = field === 'catalog' ? [DEFAULT, ...rest] : rest;
      const isHeld = field === 'catalog' || field === 'catalogs';

      if (!isHeld || isNil(catalog) || isNil(name)) {
        return [];
      }

      const read: CatalogEntry = {
        ...entry,
        path,
        catalog,
        name,
      };

      return read;
    });
};

// What the catalogs of the workspace hold, whichever manager reads them.
export const catalogsIn = (world: World): CatalogEntry[] => {
  return CATALOG_FILES
    .flatMap((path) => {
      const text = textOf(world.get(path));

      return catalogEntriesIn(text, path);
    });
};

export const defaultRangesOf = (entries: readonly CatalogEntry[]): Ranges => {
  const ranges = entries
    .flatMap(({
      catalog,
      name,
      range,
    }) => {
      const entry: [string, string][] = catalog === DEFAULT ? [[name, range]] : [];

      return entry;
    });

  return new Map(ranges);
};

// The catalog a range names, undefined where it names none.
export const catalogNamed = (range: ShareValue | undefined): string | undefined => {
  const protocol = 'catalog:';

  if (!isString(range) || !range.startsWith(protocol)) {
    return undefined;
  }

  return range === protocol ? DEFAULT : range.slice(protocol.length);
};

// The entry a `catalog:` stands for, undefined where the range is no such one or its catalog lacks the name.
export const heldEntryOf = (
  entries: readonly CatalogEntry[],
  name: string,
  range: ShareValue | undefined,
): CatalogEntry | undefined => {
  const catalog = catalogNamed(range);

  return entries
    .findLast((entry) => {
      return entry.catalog === catalog && entry.name === name;
    });
};

export const heldRangeOf = (
  entries: readonly CatalogEntry[],
  name: string,
  range: ShareValue | undefined,
): string | undefined => {
  return heldEntryOf(entries, name, range)?.range;
};

// The text with each range replaced where it stands, and every other byte kept. Catalogs may share a place.
export const movedText = (text: string, moves: readonly EntryMove[]): string => {
  const placed = uniqBy(moves, ({ entry }) => {
    return entry.start;
  });

  return sortBy(placed, [({ entry }) => {
    return entry.start;
  }])
    .reduceRight((moved, { entry: { start, end }, to }) => {
      return `${moved.slice(0, start)}${to}${moved.slice(end)}`;
    }, text);
};
