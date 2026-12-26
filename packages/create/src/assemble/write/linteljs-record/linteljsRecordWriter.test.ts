import {
  describe,
  expect,
  it,
} from 'vitest';

import { type PackageManager } from '@config/types';

import { type LinteljsRecord, linteljsRecordWriter } from './linteljsRecordWriter';

const MANAGERS: [PackageManager, string, string, string][] = [
  [
    'npm',
    'npm run check',
    'npx @linteljs/create sync',
    'npm run lint',
  ],
  [
    'yarn',
    'yarn check',
    'yarn dlx @linteljs/create sync',
    'yarn lint',
  ],
  [
    'bun',
    'bun run check',
    'bunx @linteljs/create sync',
    'bun run lint',
  ],
];

const RECORD: LinteljsRecord = {
  name: '@acme/demo-app',
  host: {
    packageManager: 'pnpm',
    packageManagerVersion: '12.4.1',
    nodeVersion: '26.9.0',
  },
  framework: 'react',
  scripts: {
    lint: 'eslint .',
    typecheck: 'tsc --noEmit',
  },
  gates: ['lint', 'typecheck'],
  questions: [
    {
      key: 'styling',
      flag: 'styling',
      prompt: 'Styling',
      kind: 'choice',
      scope: 'project',
      default: 'css',
      values: {},
    },
  ],
  answers: { styling: 'css' },
  translated: false,
  versions: {
    '@linteljs/eslint-config': '^2.0.0',
    'react': '^19.3.0',
    'typescript': '~5.9.3',
  },
};

describe('linteljsRecordWriter', () => {
  it('writes a header an agent may edit under, and every export the starter pages read', () => {
    const text = linteljsRecordWriter(RECORD);

    const expected = [
      '// Written once by linteljs, and yours to edit: the starter pages read it.',
      'export const NAME = \'demo-app\';',
      '',
      'export const CHECK = \'pnpm check\';',
      '',
      'export const SYNC = \'pnpm dlx @linteljs/create sync\';',
      '',
      'export const GATE = [',
      '  {',
      '    command: \'pnpm lint\',',
      '    runs: \'eslint .\',',
      '  },',
      '  {',
      '    command: \'pnpm typecheck\',',
      '    runs: \'tsc --noEmit\',',
      '  },',
      '] as const;',
      '',
      'export const STACK = [',
      '  {',
      '    name: \'linteljs\',',
      '    version: \'2.0.0\',',
      '  },',
      '  {',
      '    name: \'react\',',
      '    version: \'19.3.0\',',
      '  },',
      '  {',
      '    name: \'typescript\',',
      '    version: \'5.9.3\',',
      '  },',
      '  {',
      '    name: \'node\',',
      '    version: \'26.9.0\',',
      '  },',
      '  {',
      '    name: \'pnpm\',',
      '    version: \'12.4.1\',',
      '  },',
      '] as const;',
      '',
      'export const ANSWERS = [',
      '  {',
      '    label: \'Styling\',',
      '    value: \'css\',',
      '  },',
      '] as const;',
      '',
    ].join('\n');
    expect(text).toBe(expected);
  });

  it.each(MANAGERS)('names the check and the sync %s runs', (packageManager, check, sync, lint) => {
    const text = linteljsRecordWriter({
      ...RECORD,
      host: {
        ...RECORD.host,
        packageManager,
      },
    });

    expect(text).toContain(`export const CHECK = '${check}';`);
    expect(text).toContain(`export const SYNC = '${sync}';`);
    expect(text).toContain(`    command: '${lint}',`);
  });
});
