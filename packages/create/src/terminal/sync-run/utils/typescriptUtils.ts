import { uniq } from 'es-toolkit';

import { VERSIONS } from '@assemble/build/tree/constants';
import { stringRecordOf } from '@assemble/utils/shareUtils';
import { Refused } from '@choices/errors/refused/refusedError';
import { type TypescriptPin, typescriptPinsIn } from '@reconcile/run/typescript-pins/typescriptPinsRun';
import { isRefusedTypescript } from '@reconcile/run/utils/moveUtils';
import { type World } from '@reconcile/types';
import { catalogsIn, heldEntryOf } from '@reconcile/utils/catalogUtils';

import { type Tree } from '../../../verify/constants';

import { manifestIn, manifestPathsOf } from './manifestUtils';

const FIELDS = ['dependencies', 'devDependencies'];

const listedIn = (tree: Tree, world: World): TypescriptPin[] => {
  return manifestPathsOf(tree)
    .flatMap((path) => {
      const manifest = manifestIn(world, path);

      return FIELDS
        .flatMap((field) => {
          const { typescript: range } = stringRecordOf(manifest, field);
          const listed: TypescriptPin[] = range === undefined
            ? []
            : [{
                path,
                field,
                range,
              }];

          return listed;
        });
    });
};

// Refused before the first write: sync moves no project to another major of TypeScript.
export const typescriptCheck = (tree: Tree, world: World): void => {
  const catalogs = catalogsIn(world);
  const lines = [...listedIn(tree, world), ...typescriptPinsIn(world)]
    .map((listed) => {
      const entry = heldEntryOf(catalogs, 'typescript', listed.range);

      if (entry === undefined) {
        return listed;
      }

      const {
        path,
        keys,
        range,
      } = entry;
      const held: TypescriptPin = {
        path,
        field: keys
          .slice(0, -1)
          .join('.'),
        range,
      };

      return held;
    })
    .filter(({ range }) => {
      return range
        .split('||')
        .some((alternative) => {
          const held = alternative.trim();

          return isRefusedTypescript(held);
        });
    })
    .map(({
      path,
      field,
      range,
    }) => {
      const { typescript: ours = range } = VERSIONS;

      return `\n  ${path} ${field}: ${range} -> ${ours}`;
    });

  if (lines.length === 0) {
    return;
  }

  const places = uniq(lines).join('');

  const refusal = 'nothing was written: linteljs needs TypeScript 6, and a range here can install another. Write '
    + `the one after the arrow, install, and run sync again:${places}`;

  throw new Refused(refusal);
};
