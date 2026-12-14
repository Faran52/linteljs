import {
  type Share,
  shareOf,
  type ShareValue,
  underlaidShare,
} from '../../utils/shareUtils';

import { MANIFEST_KEYS } from './constants';

export interface ManifestWrite {
  path: string;
  content: string;
}

const orderedOf = (manifest: Share): Share => {
  const unplaced = Object.keys(manifest)
    .find((key) => {
      return !MANIFEST_KEYS.includes(key);
    });

  if (unplaced !== undefined) {
    throw new Error(`manifest key ${unplaced} has no place in the written order`);
  }

  const entries = MANIFEST_KEYS
    .flatMap((key) => {
      const value = manifest[key];

      if (value === undefined) {
        const none: [string, ShareValue][] = [];

        return none;
      }

      const entry: [string, ShareValue][] = [[key, value]];

      return entry;
    });

  return Object.fromEntries(entries);
};

// The first browser's manifest is manifest.json; each other browser gets its own, its piece laid over the common keys.
export const manifestWriter = (share: Share, browsers: readonly string[]): ManifestWrite[] => {
  const common = shareOf(share, 'manifest');
  const pieces = shareOf(share, 'manifestByBrowser');

  return browsers
    .map((browser, index) => {
      const piece = shareOf(pieces, browser);
      const manifest = underlaidShare(common, piece);
      const ordered = orderedOf(manifest);
      const write: ManifestWrite = {
        path: index === 0 ? 'manifest.json' : `manifest.${browser}.json`,
        content: `${JSON.stringify(ordered, null, 2)}\n`,
      };

      return write;
    });
};
