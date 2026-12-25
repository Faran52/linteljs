import { type Compiled, type CompiledConfig } from '../../../types';
import { basesOf } from '../../../utils/tsconfigUtils';
import {
  DEPRECATED_OPTIONS,
  type DroppedOption,
  REMOVED_OPTIONS,
} from '../constants';

import { droppedIn } from './deprecatedUtils';
import { callersOf } from './importUtils';
import { isInteropOff, optionOf } from './optionUtils';

// Said of the config that sets one, not of each that extends it.
const linesOf = (
  path: string,
  { config, options }: CompiledConfig,
  configs: Compiled['configs'],
  dropped: readonly DroppedOption[],
): string => {
  const bases = basesOf(path, config)
    .flatMap((base) => {
      return configs.get(base) ?? [];
    });

  return droppedIn(options, dropped)
    .filter(({ name }) => {
      return !bases
        .some((base) => {
          return optionOf(base.options, name) === optionOf(options, name);
        });
    })
    .map(({ name, instead }) => {
      return `\n    ${name}: ${instead}`;
    })
    .join('');
};

const droppedOf = (path: string, compiled: CompiledConfig, configs: Compiled['configs']): string[] => {
  const removed = linesOf(path, compiled, configs, REMOVED_OPTIONS);
  const deprecated = linesOf(path, compiled, configs, DEPRECATED_OPTIONS);
  const failing = `${path} sets what TypeScript 6 no longer takes, so its build and typecheck fail until you change `
    + 'it:';
  const passing = `${path} sets what TypeScript 7 drops, and 6 takes only with "ignoreDeprecations": "6.0". Change it `
    + 'before you move to 7:';
  const notices = [
    ...(removed === '' ? [] : [`${failing}${removed}`]),
    ...(deprecated === '' ? [] : [`${passing}${deprecated}`]),
  ];

  return notices;
};

const unreadOf = (path: string, { isWhole }: CompiledConfig): string[] => {
  const notice = `${path} extends a config this run could not read, such as one of a package that is not installed. `
    + 'TypeScript 6 leaves out what 5 took where a config says nothing. Where none of them sets these, add `"types": '
    + '["*"]`, `"noUncheckedSideEffectImports": false` for an import of a stylesheet, and the `rootDir` it asks for.';

  const notices = isWhole ? [] : [notice];

  return notices;
};

const callingOf = ({ sources, configs }: Compiled, after: Compiled['configs']): string[] => {
  const off = [...configs]
    .filter(([, { options }]) => {
      return isInteropOff(options);
    });
  const names = off
    .map(([path]) => {
      return path;
    });
  const offPaths = new Set(names);
  const isKept = [...after]
    .some(([path, { options }]) => {
      return offPaths.has(path) && options['esModuleInterop'] === false;
    });
  const isUnread = off
    .some(([, { isWhole }]) => {
      return !isWhole;
    });
  const callers = callersOf(sources);
  const said = `${callers.join(', ')}: calls a package imported with \`import * as\`, which TypeScript`;
  const later = `${said} 7 refuses. Before you move to 7, write \`import x from 'x'\` and remove \`esModuleInterop: `
    + 'false`, both in one change.';
  const failing = `${said} 6 refuses where no config sets \`esModuleInterop: false\`. Write \`import x from 'x'\`.`;
  const notices = [
    ...(isKept ? [later] : []),
    ...(isUnread ? [failing] : []),
  ];

  return callers.length === 0 ? [] : notices;
};

// What of the project's TypeScript 6 or 7 refuses, and this run does not change. `after` is the configs as it leaves
// them.
export const refusedOf = (compiled: Compiled, after: Compiled['configs']): string[] => {
  const own = [...after]
    .flatMap(([path, config]) => {
      const notices = [...droppedOf(path, config, after), ...unreadOf(path, config)];

      return notices;
    });
  const refused = [...own, ...callingOf(compiled, after)];

  return refused;
};
