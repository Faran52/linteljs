import { posix } from 'node:path';

import { parsedAs } from '@utils/objectUtils';

import { type TreeWrite } from '../../../../verify/constants';
import { isShare, stringRecordOf } from '../../../utils/shareUtils';

// The scripts of a directory's written package.json, none where it has none.
export const scriptsIn = (writes: readonly TreeWrite[], dir: string): Record<string, string> => {
  const path = posix.join(dir, 'package.json');
  const written = writes
    .find((write) => {
      return write.path === path;
    });

  if (written === undefined) {
    return {};
  }

  const manifest = parsedAs(written.content, isShare);

  if (manifest === null) {
    throw new TypeError(`${path} is not an object`);
  }

  return stringRecordOf(manifest, 'scripts');
};
