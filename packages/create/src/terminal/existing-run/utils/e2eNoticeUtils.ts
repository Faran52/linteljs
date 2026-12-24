import { isString } from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import { stringRecordOf } from '@assemble/utils/shareUtils';
import { type Change, type World } from '@reconcile/types';

import { manifestAfter } from './keptVersionUtils';

const CONFIG = 'playwright.config.ts';

const SPEC = /^e2e\/.*\.e2e\.ts$/u;

const SERVER_SCRIPT = /node --run (?<script>[\w:-]+)/gu;

const SERVED_PORT = /localhost:(?<port>\d+)/u;

const SCRIPT_PORT = /(?:--port|-p|\bPORT)[= ](?<port>\d+)/u;

const NO_SPEC = `${CONFIG} runs the specs in e2e/ whose name ends in .e2e.ts, and there is none: add one, such as `
  + 'e2e/home.e2e.ts. The e2e script fails until then.';

const PORT_LINE = 'change its BASE_URL line.';

const portIn = (text: string, pattern: RegExp): string | undefined => {
  return pattern.exec(text)?.groups?.['port'];
};

// The spec is the project's to write, since ours opens the pages of our starter, and so is a server of its own.
export const e2eNoticesOf = (world: World, changes: readonly Change[], tracked: readonly string[]): string[] => {
  const manifest = manifestAfter(world, changes);
  const scripts = stringRecordOf(manifest, 'scripts');
  const hasSpec = tracked
    .some((path) => {
      return SPEC.test(path);
    });

  return changes
    .flatMap((change) => {
      if (change.kind !== 'create' || change.path !== CONFIG) {
        return [];
      }

      const text = textOf(change.content);
      const served = portIn(text, SERVED_PORT);
      const run = [...text.matchAll(SERVER_SCRIPT)]
        .map(({ groups }) => {
          return groups?.['script'];
        })
        .filter(isString);
      const missing = run
        .filter((script) => {
          return scripts[script] === undefined;
        })
        .map((script) => {
          return `${CONFIG} serves the app with a ${script} script, and package.json has none: change the command line `
            + 'under webServer to what builds and serves yours.';
        });
      const elsewhere = run
        .flatMap((script) => {
          const { [script]: command = '' } = scripts;
          const port = portIn(command, SCRIPT_PORT);

          if (port === undefined || port === served) {
            return [];
          }

          const notices = [`your ${script} script serves port ${port}, and ${CONFIG} opens another: ${PORT_LINE}`];

          return notices;
        });
      const notices = [
        ...(hasSpec ? [] : [NO_SPEC]),
        ...missing,
        ...elsewhere,
      ];

      return notices;
    });
};
