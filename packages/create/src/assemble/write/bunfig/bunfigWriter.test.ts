import { expect, it } from 'vitest';

import { bunfigWriter } from './bunfigWriter';

const VERSIONS = {
  '@nuxt/test-utils': '^4.5.0',
  'lightningcss': '1.30.1',
};

it('excludes the linteljs packages from the two day release age', () => {
  const text = bunfigWriter({}, VERSIONS);

  const expected = [
    '[install]',
    'minimumReleaseAge = 172800',
    'minimumReleaseAgeExcludes = ["@linteljs/eslint-config", "@linteljs/eslint-plugin"]',
    '',
  ].join('\n');

  expect(text).toBe(expected);
});

it('excludes each named package after them, at the lowest version of its range', () => {
  const text = bunfigWriter({ releaseAgeExclude: ['lightningcss', '@nuxt/test-utils'] }, VERSIONS);
  const excludes = [
    '"@linteljs/eslint-config"',
    '"@linteljs/eslint-plugin"',
    '"@nuxt/test-utils@4.5.0"',
    '"lightningcss@1.30.1"',
  ].join(', ');

  expect(text).toBe(`[install]\nminimumReleaseAge = 172800\nminimumReleaseAgeExcludes = [${excludes}]\n`);
});
