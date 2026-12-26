import { minBy } from 'es-toolkit';

import { ERROR_PREFIX } from '../../config/constants';
import {
  HOSTS,
  OPTION_VALUES,
  SUGGESTION_DISTANCE,
  VITE_CRX_ISLANDS,
} from '../constants';

import type { LinteljsOptions } from '../../types';

type OptionValue = LinteljsOptions[keyof LinteljsOptions];

const isOptionName = (name: string): name is keyof LinteljsOptions => {
  return Object.hasOwn(OPTION_VALUES, name);
};

export const editDistance = (from: string, to: string): number => {
  let previous = Array.from({ length: to.length + 1 }, (_, index) => {
    return index;
  });
  let distance = to.length;

  const fromChars = Array.from(from);

  for (const [row, fromChar] of fromChars.entries()) {
    let diagonal = row;
    let left = row + 1;
    const current = [left];

    for (const [column, above] of previous
      .slice(1)
      .entries()) {
      left = Math.min(above + 1, left + 1, diagonal + (fromChar === to[column] ? 0 : 1));
      diagonal = above;
      current.push(left);
    }

    previous = current;
    distance = left;
  }

  return distance;
};

const hint = (value: string, names: string[]): string => {
  const close = names
    .filter((name) => {
      return editDistance(value, name) <= SUGGESTION_DISTANCE;
    });
  const closest = minBy(close, (name) => {
    return editDistance(value, name);
  });

  return closest === undefined
    ? ` Expected one of: ${names.join(', ')}.`
    : ` Did you mean '${closest}'?`;
};

const checkValue = (name: string, value: OptionValue, allowed: string[]): void => {
  const isAllowed = allowed
    .some((name) => {
      return name === value;
    });

  if (isAllowed) {
    return;
  }

  const shown = JSON.stringify(value);
  const suggestion = hint(typeof value === 'string' ? value : shown, allowed);

  throw new Error(`${ERROR_PREFIX} ${name} cannot be ${shown}.${suggestion}`);
};

const checkNames = (options: LinteljsOptions): void => {
  const names = Object.keys(OPTION_VALUES);

  for (const name of Object.keys(options)) {
    if (!isOptionName(name)) {
      throw new Error(`${ERROR_PREFIX} unknown option '${name}'.${hint(name, names)}`);
    }

    const value = options[name];
    const allowed = OPTION_VALUES[name];
    const entries = Array.isArray(value) ? value : [value];

    if (allowed !== undefined && value !== undefined) {
      for (const entry of entries) {
        checkValue(name, entry, allowed);
      }
    }
  }
};

export const hasAngular = ({ framework, islands }: LinteljsOptions): boolean => {
  const isIsland = islands
    ?.some((island) => {
      return island === 'angular';
    }) === true;

  return framework === 'angular' || framework === 'analog' || isIsland;
};

// Throws on what TypeScript would refuse, for a config written in JavaScript or typed loosely.
export const checkOptions = (options: LinteljsOptions): void => {
  checkNames(options);

  const {
    framework,
    islands,
    styling,
    tailwind,
  } = options;

  const isHost = HOSTS
    .some((host) => {
      return host === framework;
    });

  if (islands !== undefined && !isHost) {
    throw new Error(`${ERROR_PREFIX} islands needs framework 'astro' or 'vite-crx', not ${JSON.stringify(framework)}.`);
  }

  if (framework === 'vite-crx' && islands !== undefined) {
    if (islands.length > 1) {
      const count = String(islands.length);

      throw new Error(`${ERROR_PREFIX} framework 'vite-crx' hosts one island, not ${count}.`);
    }

    for (const island of islands) {
      checkValue('vite-crx islands', island, VITE_CRX_ISLANDS);
    }
  }

  // One wants props destructured and the other forbids it, in every `.tsx`.
  if (islands?.includes('react') === true && islands.includes('solid')) {
    throw new Error(`${ERROR_PREFIX} islands cannot hold both 'react' and 'solid': `
      + '`@linteljs/prefer-destructured-props` and `solid/no-destructure` ask for opposite code in a .tsx.');
  }

  if (options.html === true && hasAngular(options)) {
    throw new Error(`${ERROR_PREFIX} html cannot be true with Angular, which lints .html itself.`);
  }

  if (tailwind !== undefined && styling !== 'tailwind') {
    throw new Error(`${ERROR_PREFIX} tailwind needs styling 'tailwind'.`);
  }
};
