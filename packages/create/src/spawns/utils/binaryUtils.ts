import {
  delimiter,
  join,
  resolve,
} from 'node:path';
import { env } from 'node:process';

import { isExecutableFile } from '@disk';

// From PATH, so `sync` can run it from another cwd and a same-named directory is not mistaken for it.
export const resolvedBinary = (name: string): string | undefined => {
  const path = env['PATH'];

  if (path === undefined) {
    return undefined;
  }

  for (const directory of path.split(delimiter)) {
    if (directory === '') {
      continue;
    }

    // On Windows a bare name beside the `.exe` is a shell script, which no spawn can run.
    const candidates = [`${name}.exe`, name]
      .map((file) => {
        const path = join(directory, file);

        return resolve(path);
      });
    const found = candidates.find(isExecutableFile);

    if (found !== undefined) {
      return found;
    }
  }

  return undefined;
};
