import { isNotNil, uniq } from 'es-toolkit';

import { VERSIONS } from '@assemble/build/tree/constants';

import { type DependencyMoves, type RangeMove } from '../../types';
import { type CatalogEntry, heldRangeOf } from '../../utils/catalogUtils';
import { jsonObjectOf, objectAt } from '../../utils/jsonUtils';
import {
  dependencyMovesOf,
  type Ranges,
  rangesOf,
} from '../utils/moveUtils';

const FIELDS = ['dependencies', 'devDependencies'];

const fieldsIn = (text: string, path: string): Ranges[] => {
  const manifest = jsonObjectOf(text, path);

  return FIELDS
    .map((field) => {
      const held = objectAt(manifest, field, path);

      return rangesOf(held);
    });
};

// The ranges a planned package.json asks for, each `catalog:` as the version it stands for.
export const plannedRangesIn = (text: string, path: string): Ranges => {
  const versioned = fieldsIn(text, path)
    .flatMap((ranges) => {
      const listed = [...ranges];

      return listed;
    })
    .map(([name, range]) => {
      const { [name]: version = range } = VERSIONS;
      // The project's own catalog may lack the name, and `catalog:` would then stop the install.
      const entry: [string, string] = [name, range === 'catalog:' ? version : range];

      return entry;
    });

  return new Map(versioned);
};

// A package in both fields moves in each.
export const dependenciesRun = (
  planned: string,
  current: string,
  path: string,
  catalogs: readonly CatalogEntry[],
): DependencyMoves => {
  const fields = fieldsIn(current, path);
  const moves = [...plannedRangesIn(planned, path)]
    .flatMap(([name, to]) => {
      const held = fields
        .map((field) => {
          return field.get(name);
        })
        .filter(isNotNil);
      const missing: RangeMove[] = [{
        name,
        to,
      }];
      const listed = uniq(held)
        .map((from) => {
          const move: RangeMove = {
            name,
            from,
            to,
          };

          return move;
        });

      return listed.length === 0 ? missing : listed;
    })
    // A range a catalog holds moves there.
    .filter(({ name, from }) => {
      return heldRangeOf(catalogs, name, from) === undefined;
    });

  return dependencyMovesOf(moves);
};
