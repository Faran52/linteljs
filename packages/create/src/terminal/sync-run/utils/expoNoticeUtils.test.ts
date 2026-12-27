import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Plan, type PlannedProject } from '@resolve/types';

import { expoNoticesOf } from './expoNoticeUtils';

const CONFIG = `['expo-localization', {
  supportsRTL: false,
  supportedLocales: { ios: ['en'], android: ['en'] },
}]`;

const planOf = (first: PlannedProject, ...rest: PlannedProject[]): Plan => {
  const plan: Plan = {
    workspace: {
      name: 'shop',
      packageName: 'shop',
      isMonorepo: true,
      packageManager: 'pnpm',
      packageManagerVersion: '12.0.0',
      nodeVersion: '26',
    },
    projects: [first, ...rest],
    steps: [],
  };

  return plan;
};

const projectOf = (target: string, languages: string[]): PlannedProject => {
  const project: PlannedProject = {
    name: 'mobile',
    packageName: 'mobile',
    dir: 'apps/mobile',
    shell: target,
    answers: {
      target,
      languages,
    },
  };

  return project;
};

const world = new Map([['apps/mobile/app.config.ts', CONFIG]]);

describe('expoNoticesOf', () => {
  it('names the file, each place and the lines to add', () => {
    const plan = planOf(projectOf('next', ['ar']), projectOf('expo', ['ar']));
    const notices = expoNoticesOf(plan, world);

    expect(notices).toEqual([
      [
        'apps/mobile/app.config.ts is yours and lacks languages that linteljs.config.json records. '
        + 'Add these lines to it:',
        '  in place of supportsRTL: false:',
        '    supportsRTL: true,',
        '  in supportedLocales.ios:',
        "    'ar',",
        '  in supportedLocales.android:',
        "    'ar',",
      ].join('\n'),
    ]);
  });

  it('keeps the depth of a block', () => {
    const project = projectOf('expo', ['ja']);
    const bare = new Map([['apps/mobile/app.config.ts', "['expo-localization', { supportsRTL: false }]"]]);
    const [notice] = expoNoticesOf(planOf(project), bare);

    expect(notice).toContain('    supportedLocales: {\n      ios: [\n        \'en\',\n        \'ja\',\n      ],\n');
  });

  it.each([
    [
      'no languages',
      [],
      world,
    ],
    [
      'every language declared',
      ['en'],
      world,
    ],
    [
      'no app.config.ts',
      ['ar'],
      new Map([['apps/mobile/app.config.ts', null]]),
    ],
  ])('is silent with %s', (_, languages, files) => {
    const plan = planOf(projectOf('expo', languages));
    const notices = expoNoticesOf(plan, files);

    expect(notices).toEqual([]);
  });
});
