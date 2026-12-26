import { join } from 'node:path';

import {
  ownBlockNames,
  ruleIdsFor,
  startsWith,
} from '@mocks/lintText';
import { layerWithoutConfig } from '@mocks/presets';
import {
  describe,
  expect,
  it,
} from 'vitest';

import angular from '../../frameworks/angular/angularFramework';
import astro from '../../frameworks/astro/astroFramework';
import react from '../../frameworks/react/reactFramework';
import base from '../../layers/base/baseLayer';

import tailwind from './tailwindLibrary';

import type { Layer } from '../../types';

const CWD_SETTINGS: Layer = [{
  settings: { 'better-tailwindcss': { cwd: join(import.meta.dirname, '../../..') } },
}];

const STYLES_FILE = 'src/components/Card.styles.ts';

const LONG_CLASSES = 'flex flex-wrap items-baseline '
  .repeat(5)
  .trim();

const LONG_CODE = 'first + '
  .repeat(20)
  .concat('last');

const layer = (): Layer => {
  const built = [
    ...base(),
    ...react(),
    ...tailwind(),
    ...CWD_SETTINGS,
  ];

  return built;
};

const ownBlockOf = (built: Layer): Layer[number] => {
  const block = built
    .find((entry) => {
      return entry.name === 'linteljs/tailwind/rules';
    });

  if (block === undefined) {
    throw new Error('the tailwind layer no longer carries a @linteljs/tailwind block');
  }

  return block;
};

describe('tailwind', () => {
  it('reports a duplicate utility in a class string', async () => {
    const lines = [
      'export const Card = () => {',
      '  return <div className="p-2 p-2">x</div>;',
      '};',
      '',
    ];
    const code = lines.join('\n');
    const ruleIds = await ruleIdsFor(layer(), code, 'src/components/Card.tsx');

    expect(ruleIds).toContain('better-tailwindcss/no-duplicate-classes');
  });

  it('reports a duplicate utility in the template of an astro page', async () => {
    const page = '---\n---\n\n<div class="p-2 p-2">x</div>\n';
    const config = [
      ...base({ astro: true }),
      ...tailwind(),
      ...CWD_SETTINGS,
      ...astro(),
    ];
    const ruleIds = await ruleIdsFor(config, page, 'src/pages/index.astro');

    expect(ruleIds).toContain('better-tailwindcss/no-duplicate-classes');
  });

  it('reports a duplicate utility in an Angular template, inline or not, when handed its glob', async () => {
    const markup = '<p class="p-2 p-2">x</p>';
    const inline = [
      "import { Component } from '@angular/core';",
      '',
      `@Component({ selector: 'app-card', template: \`${markup}\` })`,
      'export class Card {}',
      '',
    ];
    const component = inline.join('\n');
    const config = [
      ...base(),
      ...angular(),
      ...tailwind(undefined, ['**/*.html']),
      ...CWD_SETTINGS,
    ];
    const inFile = await ruleIdsFor(config, `${markup}\n`, 'src/app/card.html');
    const inComponent = await ruleIdsFor(config, component, 'src/app/card.ts');

    expect(inFile).toContain('better-tailwindcss/no-duplicate-classes');
    expect(inComponent).toContain('better-tailwindcss/no-duplicate-classes');
  });

  it('reports classes out of the enforced order', async () => {
    const lines = [
      'export const Card = () => {',
      '  return <div className="text-sm flex">x</div>;',
      '};',
      '',
    ];
    const code = lines.join('\n');
    const ruleIds = await ruleIdsFor(layer(), code, 'src/components/Card.tsx');

    expect(ruleIds).toContain('better-tailwindcss/enforce-consistent-class-order');
  });

  it('carries the entry point through to the plugin when given one', () => {
    const expected = { 'better-tailwindcss': { entryPoint: './src/app/globals.css' } };

    const block = ownBlockOf(tailwind('./src/app/globals.css'));

    expect(block.settings).toEqual(
      expected,
    );
  });

  it('sets no entry point when none is given', () => {
    const block = ownBlockOf(tailwind());
    expect(block.settings).toBeUndefined();
  });

  it('stays quiet on a clean class string', async () => {
    const lines = [
      'export const Card = () => {',
      '  return <div className="flex p-2 text-sm">x</div>;',
      '};',
      '',
    ];
    const code = lines.join('\n');
    const ruleIds = await ruleIdsFor(layer(), code, 'src/components/Card.tsx');

    const pluginReported = ruleIds.some(startsWith('better-tailwindcss/'));
    expect(pluginReported).toBe(false);
  });

  it('holds a styles file to the line limit without base', async () => {
    const code = `export const value = ${LONG_CODE};\n`;
    const ruleIds = await ruleIdsFor(tailwind(), code, STYLES_FILE);

    expect(ruleIds).toContain('@stylistic/max-len');
  });

  it('names every block it writes', () => {
    const actual = ownBlockNames(tailwind());
    const expected = ['linteljs/tailwind/rules', 'linteljs/tailwind/styles'];

    expect(actual).toEqual(expected);
  });

  it('leaves a class the theme does not know alone', async () => {
    const lines = [
      'export const Card = () => {',
      '  return <div className="flex brand-card">x</div>;',
      '};',
      '',
    ];
    const code = lines.join('\n');

    const ruleIds = await ruleIdsFor(layer(), code, 'src/components/Card.tsx');
    expect(ruleIds).not.toContain('better-tailwindcss/no-unknown-classes');
  });

  it.each([
    ['one class string', `export const row = { class: '${LONG_CLASSES}' };\n`],
    [
      'a pair of class strings',
      `export const input = (bad: boolean) => {\n  return bad ? '${LONG_CLASSES}' : '${LONG_CLASSES}';\n};\n`,
    ],
    [
      'a class string that ends its line',
      `export const input = (bad: boolean) => {\n  return bad\n    ? '${LONG_CLASSES}'\n    : 'flex';\n};\n`,
    ],
    ['a class string that holds a quote', `export const row = { class: "${LONG_CLASSES} before:content-['x']" };\n`],
  ])('lets %s run past the line limit in a styles file', async (_title, code) => {
    const ruleIds = await ruleIdsFor(layer(), code, STYLES_FILE);

    expect(ruleIds).not.toContain('@stylistic/max-len');
  });

  it.each([
    ['code with no string', `export const value = ${LONG_CODE};\n`],
    ['code beside a class string', `export const value = { class: 'flex', total: ${LONG_CODE} };\n`],
  ])('reports %s past the line limit in a styles file', async (_title, code) => {
    const ruleIds = await ruleIdsFor(layer(), code, STYLES_FILE);

    expect(ruleIds).toContain('@stylistic/max-len');
  });

  it('measures the code around the strings against the same limit as base', async () => {
    const head = "export const row = { class: 'flex', total: ";
    const tail = ' };';
    const around = `${head}${tail}`.replace("'flex'", '').length;
    const fitting = 'x'.repeat(120 - around);

    const within = await ruleIdsFor(layer(), `${head}${fitting}${tail}\n`, STYLES_FILE);
    const past = await ruleIdsFor(layer(), `${head}${fitting}x${tail}\n`, STYLES_FILE);

    expect(within).not.toContain('@stylistic/max-len');
    expect(past).toContain('@stylistic/max-len');
  });

  it('keeps what base exempts in a styles file', async () => {
    const url = `// https://example.com/${'a'.repeat(130)}\nexport const value = 1;\n`;
    const attribute = `const svg = \`\n  d="${'M10 3.22l-.61 '.repeat(30)}"\n\`;\n`;

    const urlRuleIds = await ruleIdsFor(layer(), url, STYLES_FILE);
    const attributeRuleIds = await ruleIdsFor(layer(), attribute, STYLES_FILE);

    expect(urlRuleIds).not.toContain('@stylistic/max-len');
    expect(attributeRuleIds).not.toContain('@stylistic/max-len');
  });

  it('holds a long class string to the line limit outside a styles file', async () => {
    const code = `export const row = { class: '${LONG_CLASSES}' };\n`;
    const ruleIds = await ruleIdsFor(layer(), code, 'src/components/row.ts');

    expect(ruleIds).toContain('@stylistic/max-len');
  });

  it('holds a long class string to the line limit in a styles file without tailwind', async () => {
    const code = `export const row = { class: '${LONG_CLASSES}' };\n`;
    const ruleIds = await ruleIdsFor(base(), code, STYLES_FILE);

    expect(ruleIds).toContain('@stylistic/max-len');
  });

  it.each([
    ['recommended', 'better-tailwindcss/recommended'],
  ])('names %s when eslint-plugin-better-tailwindcss stops publishing it', async (key, label) => {
    const layer = await layerWithoutConfig('eslint-plugin-better-tailwindcss', key, async () => {
      const tailwindLibrary = await import('./tailwindLibrary');
      return tailwindLibrary.tailwind;
    });

    expect(layer).toThrow(`${label} is not published`);
  });
});
