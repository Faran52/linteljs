import { type Compiled, type CompiledConfig } from '../../../types';
import { basesOf } from '../../../utils/tsconfigUtils';
import { DEPRECATED_OPTIONS, NODE_MODULE } from '../constants';

import { callersOf } from './importUtils';
import { optionOf } from './optionUtils';

// Said of the config that sets one, not of each that extends it.
const deprecatedOf = (path: string, { config, options }: CompiledConfig, configs: Compiled['configs']): string[] => {
  const bases = basesOf(path, config)
    .flatMap((base) => {
      return configs.get(base) ?? [];
    });
  const lines = DEPRECATED_OPTIONS
    .filter(({ name, values }) => {
      const value = optionOf(options, name);
      const isInherited = bases
        .some((base) => {
          return optionOf(base.options, name) === value;
        });

      return value !== undefined && !isInherited && (values === undefined || values.includes(value));
    })
    .map(({ name, instead }) => {
      return `\n    ${name}: ${instead}`;
    });
  const notice = `${path} sets what TypeScript 6 reports as an error, so its build and typecheck fail until you change `
    + `it:${lines.join('')}`;

  const notices = lines.length === 0 ? [] : [notice];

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

      return !NODE_MODULE.test(module) && optionOf(options, 'esModuleInterop') !== 'true';
    });
  const callers = isChanged ? callersOf(sources) : [];
  const notice = `${callers.join(', ')}: calls a package imported with \`import * as\`, which TypeScript 6 refuses, `
    + 'since `esModuleInterop` is always on there. Write `import x from \'x\'`.';

  const notices = callers.length === 0 ? [] : [notice];

  return notices;
};

// What of the project's TypeScript 6 refuses, and this run does not change.
export const refusedOf = (compiled: Compiled): string[] => {
  const { configs } = compiled;
  const own = [...configs]
    .flatMap(([path, config]) => {
      const notices = [...deprecatedOf(path, config, configs), ...unreadOf(path, config)];

      return notices;
    });
  const refused = [...own, ...callingOf(compiled)];

  return refused;
};
