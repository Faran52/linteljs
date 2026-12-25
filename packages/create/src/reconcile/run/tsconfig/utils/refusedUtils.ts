import { type Compiled, type CompiledConfig } from '../../../types';
import { basesOf } from '../../../utils/tsconfigUtils';
import {
  DEPRECATED_OPTIONS,
  type DroppedOption,
  NODE_MODULE,
  REMOVED_OPTIONS,
} from '../constants';

import { droppedIn } from './deprecatedUtils';
import { callersOf } from './importUtils';
import { optionOf } from './optionUtils';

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

const callingOf = ({ sources, configs }: Compiled): string[] => {
  const isChanged = [...configs.values()]
    .some(({ options }) => {
      const module = optionOf(options, 'module') ?? '';

      return !NODE_MODULE.test(module) && optionOf(options, 'esModuleInterop') === undefined;
    });
  const callers = isChanged ? callersOf(sources) : [];
  const notice = `${callers.join(', ')}: calls a package imported with \`import * as\`, which TypeScript 6 refuses, `
    + 'since `esModuleInterop` is always on there. Write `import x from \'x\'`.';

  const notices = callers.length === 0 ? [] : [notice];

  return notices;
};

// What of the project's TypeScript 6 or 7 refuses, and this run does not change.
export const refusedOf = (compiled: Compiled): string[] => {
  const { configs } = compiled;
  const own = [...configs]
    .flatMap(([path, config]) => {
      const notices = [...droppedOf(path, config, configs), ...unreadOf(path, config)];

      return notices;
    });
  const refused = [...own, ...callingOf(compiled)];

  return refused;
};
