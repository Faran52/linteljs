import { join } from 'node:path';

import {
  codeLines,
  functionOf,
  isIgnored,
  messagesForFile,
  ownBlockNames,
  ruleIdsFor,
  ruleIdsForFile,
  ruleIdsForSfc,
  SFC_FIXTURES,
  sortsAheadOfPackages,
  startsWith,
} from '@mocks/lintText';
import { layerWithoutConfig } from '@mocks/presets';
import {
  describe,
  expect,
  it,
} from 'vitest';

import base from '../../layers/base/baseLayer';
import typescript from '../../layers/typescript/typescriptLayer';

import vue, { vueGroup } from './vueFramework';

describe('vue', () => {
  // Ahead of every .vue case: switching `extraFileExtensions` reloads each open project.
  it('lets a .ts file pass an imported component along', async () => {
    const file = join(SFC_FIXTURES, 'registerHome.ts');
    const plainConfig = [...base(), ...typescript()];
    const plain = await ruleIdsForFile(plainConfig, file);
    const composedConfig = [
      ...base(),
      ...typescript(),
      ...vue(),
    ];
    const composed = await ruleIdsForFile(composedConfig, file);

    expect(plain).toContain('@typescript-eslint/no-unsafe-argument');
    expect(plain).toContain('@typescript-eslint/no-unsafe-assignment');
    expect(composed).not.toContain('@typescript-eslint/no-unsafe-argument');
    expect(composed).not.toContain('@typescript-eslint/no-unsafe-assignment');
  });

  it('parses a single-file component and reports on its template', async () => {
    const ruleIds = await ruleIdsForFile(vue(), join(SFC_FIXTURES, 'Home.vue'));

    expect(ruleIds).not.toContain(null);
    const pluginReported = ruleIds.some(startsWith('vue/'));
    expect(pluginReported).toBe(true);
  });

  it('reports accessibility findings on a template', async () => {
    const layer = [
      ...base(),
      ...typescript(),
      ...vue(),
    ];
    const ruleIds = await ruleIdsForFile(layer, join(SFC_FIXTURES, 'Inaccessible.vue'));

    expect(ruleIds).toContain('vuejs-accessibility/alt-text');
    expect(ruleIds).toContain('vuejs-accessibility/click-events-have-key-events');
  });

  it('reports a component reaching for its own root element', async () => {
    const layer = [
      ...base(),
      ...typescript(),
      ...vue(),
    ];
    const ruleIds = await ruleIdsForFile(layer, join(SFC_FIXTURES, 'OwnElement.vue'));

    expect(ruleIds).toContain('vue/no-dollar-el');
  });

  it('accepts a label bound by for, and still reports one bound to nothing', async () => {
    const layer = [
      ...base(),
      ...typescript(),
      ...vue(),
    ];
    const messages = await messagesForFile(layer, join(SFC_FIXTURES, 'LabelledField.vue'));
    const labels = messages
      .filter((message) => {
        return message.ruleId === 'vuejs-accessibility/label-has-for';
      });

    expect(labels).toHaveLength(1);
    expect(labels[0]?.line).toBe(5);
  });

  it('still types a script block with the a11y preset in the layer', async () => {
    const layer = [
      ...base(),
      ...typescript(),
      ...vue(),
    ];
    const messages = await messagesForFile(layer, join(SFC_FIXTURES, 'Inaccessible.vue'));

    const fatal = messages
      .filter((message) => {
        return message.fatal === true;
      });

    expect(fatal).toEqual([]);
  });

  it('reaches TypeScript inside a script block with the base rules the preset scopes to .ts', async () => {
    const layer = [
      ...base(),
      ...typescript(),
      ...vue(),
    ];
    const ruleIds = await ruleIdsForFile(layer, join(SFC_FIXTURES, 'ScriptUnion.vue'));

    expect(ruleIds).toContain('@linteljs/union-newline');
    expect(ruleIds).toContain('@linteljs/no-inline-object-types');
  });

  it('leaves a plain .js file to parse untyped', async () => {
    const layer = [
      ...base(),
      ...typescript(),
      ...vue(),
    ];
    const ruleIds = await ruleIdsFor(layer, 'export const value = 1;\n', 'src/lib/value.js');

    expect(ruleIds).not.toContain(null);
  });

  it.each([
    'vue',
    'vue-router',
    'pinia',
    '@vue/test-utils',
  ])('sorts %s into its own bucket ahead of the packages', async (specifier) => {
    const config = base({ frameworkGroup: vueGroup });
    const actual = await sortsAheadOfPackages(config, specifier);
    expect(actual).toBe(true);
  });

  it('names every block it writes', () => {
    const actual = ownBlockNames(vue());
    const expected = [
      'linteljs/vue/rules',
      'linteljs/vue/sonarjs',
      'linteljs/vue/sfc-import-seam',
      'linteljs/vue/ignores',
    ];
    expect(actual).toEqual(expected);
  });

  it('reports reactive state mutated in the updated hook, a sonarjs Vue rule base leaves off', async () => {
    const script = "import { ref } from 'vue';\n\nconst count = ref(0);\n\n"
      + 'export default { updated() { count.value++; } };\n';
    const config = [...base(), ...vue()];
    const ruleIds = await ruleIdsForSfc(config, `<script>\n${script}</script>\n`, 'Card.vue');

    expect(ruleIds).toContain('sonarjs/no-mutate-reactive-state-in-updated-hook');
  });

  it('caps a component file at 500 lines of code, template and script together', async () => {
    const component = (lines: number): string => {
      return `<template>\n  <main />\n</template>\n\n<script setup>\n${codeLines(lines - 5)}</script>\n`;
    };

    const config = [...base(), ...vue()];
    const atLimit = await ruleIdsForSfc(config, component(500), 'Big.vue');
    const overLimit = await ruleIdsForSfc(config, component(501), 'Big.vue');

    expect(atLimit).not.toContain(null);
    expect(atLimit).not.toContain('max-lines');
    expect(overLimit).toContain('max-lines');
  });

  it('caps a function in a component script at 350 lines', async () => {
    const component = (lines: number): string => {
      return `<script>\n${functionOf(lines)}</script>\n`;
    };

    const config = [...base(), ...vue()];
    const atLimit = await ruleIdsForSfc(config, component(350), 'Big.vue');
    const overLimit = await ruleIdsForSfc(config, component(351), 'Big.vue');

    expect(atLimit).not.toContain('max-lines-per-function');
    expect(overLimit).toContain('max-lines-per-function');
  });

  it.each([
    ['flat/recommended', 'vue/flat/recommended'],
  ])('names %s when eslint-plugin-vue stops publishing it', async (key, label) => {
    const layer = await layerWithoutConfig('eslint-plugin-vue', key, async () => {
      const vueFramework = await import('./vueFramework');
      return vueFramework.vue;
    });

    expect(layer).toThrow(`${label} is not published`);
  });

  it.each([
    ['flat/recommended', 'vuejs-accessibility/flat/recommended'],
  ])('names %s when eslint-plugin-vuejs-accessibility stops publishing it', async (key, label) => {
    const layer = await layerWithoutConfig('eslint-plugin-vuejs-accessibility', key, async () => {
      const vueFramework = await import('./vueFramework');
      return vueFramework.vue;
    });

    expect(layer).toThrow(`${label} is not published`);
  });
});

describe('vue: ignores', () => {
  it.each([
    'dist/app.js',
  ])('ignores the build output %s', async (filePath) => {
    const ignored = await isIgnored(vue(), filePath);
    expect(ignored).toBe(true);
  });

  it('lints the source', async () => {
    const ignored = await isIgnored([...base(), ...vue()], 'src/app.ts');
    expect(ignored).toBe(false);
  });
});
