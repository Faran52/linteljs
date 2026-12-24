import { posix } from 'node:path';

import { textOf } from '@utils/contentUtils';
import { parsedAs } from '@utils/objectUtils';

import { type TreeWrite } from '../../../../verify/constants';
import { isShare, stringRecordOf } from '../../../utils/shareUtils';

const scriptsOf = (writes: readonly TreeWrite[], path: string): Record<string, string> => {
  const written = writes
    .find((write) => {
      return write.path === path;
    });

  if (written === undefined) {
    return {};
  }

  const manifest = parsedAs(textOf(written.content), isShare);

  if (manifest === null) {
    throw new TypeError(`${path} is not an object`);
  }

  return stringRecordOf(manifest, 'scripts');
};

// The scripts of a directory's written package.json, none where it has none.
export const scriptsIn = (writes: readonly TreeWrite[], dir: string): Record<string, string> => {
  const path = posix.join(dir, 'package.json');

  return scriptsOf(writes, path);
};

export const rootScriptsIn = (writes: readonly TreeWrite[]): Record<string, string> => {
  return scriptsOf(writes, 'package.json');
};
