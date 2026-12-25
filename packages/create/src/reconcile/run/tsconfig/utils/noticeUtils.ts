import { isEqual } from 'es-toolkit';

import { type Share } from '@assemble/utils/shareUtils';

import { isCommented } from '../../../utils/tsconfigUtils';
import {
  OLDEST_TARGET,
  TOOLING_TSCONFIG,
  TSCONFIG,
} from '../constants';

import { changedOptionsOf } from './mergeUtils';

const leftNoticeOf = (scripts: readonly string[], covered: readonly string[]): string => {
  const checked = ["linteljs's own files", ...covered].join(', ');
  const notice = ` The \`tsc -b\` in your ${scripts.join(', ')} script stays as it is: where it builds ${TSCONFIG}, it `
    + `now checks ${checked} too, and a type error there stops it. Name the configs it should build.`;

  return scripts.length === 0 ? '' : notice;
};

const keptNoticeOf = (kept: Share): string => {
  const values = Object.entries(kept)
    .map(([name, value]) => {
      return `${name} ${JSON.stringify(value)}`;
    });
  const isOldest = kept['target'] === OLDEST_TARGET;
  const oldest = isOldest ? ` It took ES5 as the target, and ${OLDEST_TARGET} is the oldest 6 takes.` : '';

  return values.length === 0
    ? ''
    : ` TypeScript 5 took these by itself and 6 does not, so it now sets them: ${values.join(', ')}.${oldest}`;
};

// What a config of the project gains.
export const noticeOf = (
  path: string,
  text: string,
  before: Share,
  after: Share,
  covered: readonly string[],
  scripts: readonly string[],
  kept: Share,
): string => {
  const options = changedOptionsOf(before, after);
  const gained = options.length === 0 ? [] : [`gains ${options.join(', ')}`];
  const left = isEqual(before['exclude'], after['exclude']) ? [] : ['leaves out linteljs\'s own files'];
  const found = ["linteljs's own files", ...covered].join(', ');
  const linked = isEqual(before['references'], after['references'])
    ? []
    : [`references ${TOOLING_TSCONFIG}, where ESLint finds ${found}`];
  const parts = [
    ...gained,
    ...left,
    ...linked,
  ];
  const unnamed = path === TSCONFIG ? leftNoticeOf(scripts, covered) : '';
  const ignoring = options.includes('ignoreDeprecations')
    ? ' `ignoreDeprecations` has TypeScript 6 take the options it deprecates, and 7 will not.'
    : '';
  const lost = isCommented(text) ? ' Its comments are in the .bak alone.' : '';
  const held = keptNoticeOf(kept);

  return `${path} keeps your build settings, and ${parts.join('; ')}.${held}${ignoring}${unnamed}${lost}`;
};
