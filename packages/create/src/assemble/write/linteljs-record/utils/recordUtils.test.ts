import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Host } from '@config/types';

import { type Question } from '@choices/read/manifest/manifestReader';

import {
  answerRowsOf,
  gateRowsOf,
  literal,
  nameDeclaration,
  stackRowsOf,
} from './recordUtils';

const HOST: Host = {
  packageManager: 'pnpm',
  packageManagerVersion: '12.4.1',
  nodeVersion: '26.9.0',
};

const VERSIONS = {
  '@linteljs/eslint-config': '^2.0.0',
  'react': '^19.3.0',
  'typescript': '~5.9.3',
};

const questionOf = (key: Question['key'], prompt: string, kind: Question['kind']): Question => {
  const question: Question = {
    key,
    flag: key,
    prompt,
    kind,
    scope: 'project',
    default: kind === 'multi' ? [] : 'none',
    values: {},
  };

  return question;
};

const QUESTIONS = [
  questionOf('target', 'Framework', 'choice'),
  questionOf('libraries', 'Libraries', 'multi'),
  questionOf('styling', 'Styling', 'choice'),
  questionOf('languages', 'Languages', 'multi'),
];

describe('stackRowsOf', () => {
  it('states the version as recorded, without the range it was written with, in the order a reader wants', () => {
    const rows = stackRowsOf('react', HOST, VERSIONS);

    const expected = [
      ['name: \'linteljs\'', 'version: \'2.0.0\''],
      ['name: \'react\'', 'version: \'19.3.0\''],
      ['name: \'typescript\'', 'version: \'5.9.3\''],
      ['name: \'node\'', 'version: \'26.9.0\''],
      ['name: \'pnpm\'', 'version: \'12.4.1\''],
    ];
    expect(rows).toEqual(expected);
  });

  it('prints no framework row for a project that renders with none', () => {
    const rows = stackRowsOf(undefined, HOST, VERSIONS);
    const names = rows
      .map(([name]) => {
        return name;
      });

    const expected = [
      'name: \'linteljs\'',
      'name: \'typescript\'',
      'name: \'node\'',
      'name: \'pnpm\'',
    ];
    expect(names).toEqual(expected);
  });

  it('strips only a leading range sigil from a recorded version', () => {
    const rows = stackRowsOf(undefined, HOST, { '@linteljs/eslint-config': 'workspace:^' });

    const expected = ['name: \'linteljs\'', 'version: \'workspace:^\''];
    expect(rows).toContainEqual(expected);
  });

  it.each([
    ['solid', '1.9.0'],
    ['angular', '22.2.1'],
    ['vue', '3.5.0'],
  ])('reads the %s row from the package the framework ships as', (framework, version) => {
    const versions = {
      'solid': '0.0.1',
      'solid-js': '1.9.0',
      'angular': '0.0.1',
      '@angular/core': '22.2.1',
      'vue': '3.5.0',
    };
    const rows = stackRowsOf(framework, HOST, versions);

    const expected = [`name: '${framework}'`, `version: '${version}'`];
    expect(rows).toContainEqual(expected);
  });

  it('leaves out a row whose version is unknown', () => {
    const rows = stackRowsOf('react', HOST, {});

    const expected = [
      ['name: \'node\'', 'version: \'26.9.0\''],
      ['name: \'pnpm\'', 'version: \'12.4.1\''],
    ];
    expect(rows).toEqual(expected);
  });
});

describe('gateRowsOf', () => {
  it('skips a gate the scripts lack, keeping the order of the gates', () => {
    const rows = gateRowsOf('pnpm', {
      typecheck: 'tsc --noEmit',
      lint: 'eslint .',
    }, [
      'lint',
      'test',
      'typecheck',
    ]);

    const expected = [
      ['command: \'pnpm lint\'', 'runs: \'eslint .\''],
      ['command: \'pnpm typecheck\'', 'runs: \'tsc --noEmit\''],
    ];
    expect(rows).toEqual(expected);
  });

  it('runs each gate through the manager it is given', () => {
    const rows = gateRowsOf('npm run', { build: 'vite build' }, ['build']);

    const expected = [['command: \'npm run build\'', 'runs: \'vite build\'']];
    expect(rows).toEqual(expected);
  });
});

describe('literal', () => {
  it('keeps a command of 100 columns on one line, and breaks one of 101', () => {
    const full = `${'a'.repeat(49)} ${'b'.repeat(50)}`;
    const over = `${'a'.repeat(50)} ${'b'.repeat(50)}`;
    const kept = literal(full);
    const broken = literal(over);

    expect(kept).toBe(`'${full}'`);
    expect(broken).toBe(`'${'a'.repeat(50)} '\n      + '${'b'.repeat(50)}'`);
  });
});

describe('nameDeclaration', () => {
  it('keeps a name that fills 120 columns on one line, and wraps one past them', () => {
    const full = 'a'.repeat(97);
    const over = 'a'.repeat(98);
    const kept = nameDeclaration(full);
    const wrapped = nameDeclaration(over);

    expect(kept).toBe(`export const NAME = '${full}';`);
    expect(kept).toHaveLength(120);
    expect(wrapped).toBe(`export const NAME\n  = '${over}';`);
  });

  it('breaks the longest name npm takes into joined literals, each inside 120 columns', () => {
    const name = `@${'s'.repeat(100)}/${'n'.repeat(112)}`;
    const lines = nameDeclaration(name).split('\n');
    const joined = lines
      .slice(1)
      .map((line) => {
        return line.replace(/^\s*[=+] '(.*)';?$/u, '$1');
      })
      .join('');
    const fits = lines
      .every((line) => {
        return line.length <= 120;
      });

    expect(lines).toHaveLength(3);
    expect(fits).toBe(true);
    expect(joined).toBe(name);
  });
});

describe('answerRowsOf', () => {
  it('prints each answer under its prompt in manifest order, and nothing for an unasked question', () => {
    const rows = answerRowsOf(QUESTIONS, {
      styling: 'tailwind',
      target: 'vite-react',
    }, false);

    const expected = [
      ['label: \'Framework\'', 'value: \'vite-react\''],
      ['label: \'Styling\'', 'value: \'tailwind\''],
    ];
    expect(rows).toEqual(expected);
  });

  it('prints a list answer joined, and no row for an empty one', () => {
    const rows = answerRowsOf(QUESTIONS, {
      libraries: ['zod', 'es-toolkit'],
      languages: [],
    }, false);

    const expected = [['label: \'Libraries\'', 'value: \'zod, es-toolkit\'']];
    expect(rows).toEqual(expected);
  });

  it('labels each answer by its locale key in a translated project', () => {
    const rows = answerRowsOf(QUESTIONS, {
      target: 'vite-react',
      languages: 'ja',
    }, true);

    const expected = [
      ['label: \'answerTarget\'', 'value: \'vite-react\''],
      ['label: \'answerLanguages\'', 'value: \'ja\''],
    ];
    expect(rows).toEqual(expected);
  });
});
