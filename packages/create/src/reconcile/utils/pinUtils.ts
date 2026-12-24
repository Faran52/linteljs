import { isString } from 'es-toolkit';

import { parsedAs } from '@utils/objectUtils';

import {
  isShare,
  pinnedVersionsOf,
  type Share,
  stringRecordOf,
} from '@assemble/utils/shareUtils';

import { type Tree, type TreeProject } from '../../verify/constants';
import { type World } from '../types';

export type Pins = Readonly<Record<string, string>>;

// What the project's own shell pins, as Expo's does React.
export const pinsOf = ({ shares }: TreeProject): Pins => {
  return shares
    .reduce<Pins>((pins, { share }) => {
      const merged: Pins = {
        ...pins,
        ...pinnedVersionsOf(share),
      };

      return merged;
    }, {});
};

// The ranges the project's package.json on disk lists; none where it has none to read.
export const listedIn = (world: World, dir: string): Pins => {
  const text = world.get(`${dir}/package.json`);
  const manifest: Share | null = isString(text) ? parsedAs(text, isShare) : null;
  const listed: Pins = manifest === null
    ? {}
    : {
        ...stringRecordOf(manifest, 'devDependencies'),
        ...stringRecordOf(manifest, 'dependencies'),
      };

  return listed;
};

// The pinned packages at the versions the projects that pin them have on disk, which a later SDK may have moved.
export const heldPinsOf = ({ projects }: Tree, world: World, added: string): Pins => {
  const held = projects
    .filter(({ dir }) => {
      return dir !== added;
    })
    .flatMap((project) => {
      const listed = listedIn(world, project.dir);
      const names = Object.keys(pinsOf(project));

      return Object.entries(listed)
        .filter(([name]) => {
          return names.includes(name);
        });
    });

  return Object.fromEntries(held);
};
