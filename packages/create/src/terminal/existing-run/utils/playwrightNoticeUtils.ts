import { isString } from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import { stringRecordOf } from '@assemble/utils/shareUtils';
import { type Change, type World } from '@reconcile/types';

import { manifestAfter } from '../../utils/manifestUtils';
import {
  ANOTHER_PORT,
  PLAYWRIGHT_CONFIG,
  PLAYWRIGHT_NO_SPEC,
  PLAYWRIGHT_SPEC,
  SCRIPT_PORT,
  SERVED_PORT,
  SERVER_SCRIPT,
} from '../constants';

const portIn = (text: string, pattern: RegExp): string | undefined => {
  return pattern.exec(text)?.groups?.['port'];
};

// The spec is the project's to write, since ours opens the pages of our starter, and so is a server of its own.
export const playwrightNoticesOf = (world: World, changes: readonly Change[], tracked: readonly string[]): string[] => {
  const manifest = manifestAfter(world, changes);
  const scripts = stringRecordOf(manifest, 'scripts');
  const hasSpec = tracked
    .some((path) => {
      return PLAYWRIGHT_SPEC.test(path);
    });

  return changes
    .flatMap((change) => {
      if (change.kind !== 'create' || change.path !== PLAYWRIGHT_CONFIG) {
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
          return `${PLAYWRIGHT_CONFIG} serves the app with a ${script} script, and package.json has none: change `
            + 'the command line under webServer to what builds and serves yours.';
        });
      const elsewhere = run
        .flatMap((script) => {
          const { [script]: command = '' } = scripts;
          const port = portIn(command, SCRIPT_PORT);

          if (port === undefined || port === served) {
            return [];
          }

          const notices = [`your ${script} script serves port ${port}, and ${ANOTHER_PORT}`];

          return notices;
        });
      const notices = [
        ...(hasSpec ? [] : [PLAYWRIGHT_NO_SPEC]),
        ...missing,
        ...elsewhere,
      ];

      return notices;
    });
};
