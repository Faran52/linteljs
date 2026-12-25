import { type Share } from '@assemble/utils/shareUtils';

import { type Compiled, type CompiledConfig } from '../../../types';
import { objectAt } from '../../../utils/jsonUtils';
import { basesOf } from '../../../utils/tsconfigUtils';
import {
  DEPRECATED_OPTIONS,
  type DroppedOption,
  IGNORING,
} from '../constants';

import { type Configs } from './inputUtils';
import { optionOf } from './optionUtils';

export const droppedIn = (options: Share, dropped: readonly DroppedOption[]): DroppedOption[] => {
  return dropped
    .filter(({ name, values }) => {
      const value = optionOf(options, name);

      return value !== undefined && (values === undefined || values.includes(value));
    });
};

const isDeprecated = ({ options }: CompiledConfig): boolean => {
  return droppedIn(options, DEPRECATED_OPTIONS).length > 0;
};

const ignoredIn = (options: Share): string | undefined => {
  return optionOf(options, 'ignoreDeprecations');
};

// Whether a config reads the setting from one it extends, once this run is done. The last it extends wins, and what a
// package holds stays.
const isInherited = (
  { config, options }: CompiledConfig,
  path: string,
  configs: ReadonlyMap<string | undefined, CompiledConfig>,
): boolean => {
  const { extends: named } = config;
  const listed = [named].flat();
  const bases = basesOf(path, config);
  const lastPath = bases.at(-1);
  const last = configs.get(lastPath);
  const isLocal = bases.length === listed.length;
  const isRaised = isLocal && last !== undefined && isDeprecated(last);

  return isRaised || ignoredIn(options) === ignoredIn(IGNORING);
};

// The configs that have to say it themselves for TypeScript 6 to take what they set or inherit.
export const ignoringOf = (configs: Compiled['configs']): string[] => {
  const entries = [...configs];

  return entries
    .filter(([path, compiled]) => {
      const options = objectAt(compiled.config, 'compilerOptions', path);
      const own = ignoredIn(options);
      const isSaid = own === undefined ? isInherited(compiled, path, configs) : own === ignoredIn(IGNORING);

      return isDeprecated(compiled) && !isSaid;
    })
    .map(([path]) => {
      return path;
    });
};

export const withIgnoring = (configs: Configs, ignoring: readonly string[]): Configs => {
  const entries = [...configs]
    .map(([path, config]) => {
      const compilerOptions: Share = {
        ...objectAt(config, 'compilerOptions', path),
        ...IGNORING,
      };
      const whole: Share = {
        ...config,
        compilerOptions,
      };
      const entry: [string, Share] = [path, ignoring.includes(path) ? whole : config];

      return entry;
    });

  return new Map(entries);
};
