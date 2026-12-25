import { isEqual } from 'es-toolkit';

import { type Share } from '@assemble/utils/shareUtils';

import { isCommented } from '../../../utils/tsconfigUtils';
import {
  OLDEST_TARGET,
  TOOLING_TSCONFIG,
  TSCONFIG,
} from '../constants';

import { changedOptionsOf } from './mergeUtils';

// What a root config of the project now leads to.
interface Beside {
  readonly covered: readonly string[];
  // The scripts whose build of it stays as it is.
  readonly scripts: readonly string[];
}

const leftNoticeOf = ({ scripts, covered }: Beside): string => {
  const checked = ["linteljs's own files", ...covered].join(', ');
  const notice = ` The \`tsc -b\` in your ${scripts.join(', ')} script stays as it is: where it builds ${TSCONFIG}, it `
    + `now checks ${checked} too, and a type error there stops it. Name the configs it should build.`;

  return scripts.length === 0 ? '' : notice;
};

const linkOf = (covered: readonly string[]): string => {
  const found = ["linteljs's own files", ...covered].join(', ');

  return `references ${TOOLING_TSCONFIG}, where ESLint finds ${found}`;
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

// What a config of the project gains, `beside` null where the run adds no config of ours.
export const noticeOf = (
  path: string,
  text: string,
  before: Share,
  after: Share,
  beside: Beside | null,
  kept: Share,
): string => {
  const options = changedOptionsOf(before, after);
  const gained = options.length === 0 ? [] : [`gains ${options.join(', ')}`];
  const left = isEqual(before['exclude'], after['exclude']) ? [] : ['leaves out linteljs\'s own files'];
  const isLinked = beside !== null && !isEqual(before['references'], after['references']);
  const linked = isLinked ? [linkOf(beside.covered)] : [];
  const parts = [
    ...gained,
    ...left,
    ...linked,
  ];
  const unnamed = beside !== null && path === TSCONFIG ? leftNoticeOf(beside) : '';
  const ignoring = options.includes('ignoreDeprecations')
    ? ' `ignoreDeprecations` has TypeScript 6 take the options it deprecates, and 7 will not.'
    : '';
  const lost = isCommented(text) ? ' Its comments are in the .bak alone.' : '';
  const held = keptNoticeOf(kept);

  return `${path} keeps your build settings, and ${parts.join('; ')}.${held}${ignoring}${unnamed}${lost}`;
};
