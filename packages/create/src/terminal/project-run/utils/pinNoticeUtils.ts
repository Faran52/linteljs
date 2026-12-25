import { isEmptyObject, isNotNil } from 'es-toolkit';

import { type World } from '@reconcile/types';
import {
  catalogNamed,
  catalogsIn,
  heldRangeOf,
} from '@reconcile/utils/catalogUtils';
import { listedIn, pinsOf } from '@reconcile/utils/pinUtils';

import { type Tree } from '../../../verify/constants';

// The projects that hold another version of what the added one pins: their package.json is the user's to move.
export const pinNoticesOf = ({ projects }: Tree, world: World, added: string): string[] => {
  const addition = projects
    .find(({ dir }) => {
      return dir === added;
    });
  const pins = addition === undefined ? {} : pinsOf(addition);
  const catalogs = catalogsIn(world);
  const lines = projects
    .filter((project) => {
      const own = pinsOf(project);

      return isEmptyObject(own);
    })
    .map(({ dir }) => {
      const listed = listedIn(world, dir);
      const moves = Object.entries(pins)
        .map(([name, pin]) => {
          const { [name]: range } = listed;
          const held = catalogNamed(range) === undefined ? range : heldRangeOf(catalogs, name, range);

          return held === undefined || held === pin ? null : `${name} ${held} -> ${pin}`;
        })
        .filter(isNotNil);
      const line = moves.join(', ');

      return line === '' ? null : `\n  ${dir}/package.json: ${line}`;
    })
    .filter(isNotNil);

  if (lines.length === 0) {
    return [];
  }

  const title = `${added} pins its React, and a workspace runs on one: with two installed, its check fails. `;
  const notices = [`${title}Set these exact versions, then install again:${lines.join('')}`];

  return notices;
};
