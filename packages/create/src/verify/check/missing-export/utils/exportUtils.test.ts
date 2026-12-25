import {
  describe,
  expect,
  it,
} from 'vitest';

import { type ModuleNames, moduleNamesOf } from './exportUtils';

const namesOf = (lines: readonly string[], path = 'src/main.ts'): ModuleNames => {
  return moduleNamesOf({
    path,
    text: lines.join('\n'),
  });
};

const takenOf = (lines: readonly string[], path?: string): string[] => {
  const { taken } = namesOf(lines, path);

  return taken
    .map(({ specifier, name }) => {
      return `${name} from ${specifier}`;
    });
};

describe('moduleNamesOf', () => {
  it('reads every kind of exported declaration, and none left unexported', () => {
    const { exported } = namesOf([
      'export const one = 1, two = 2;',
      'export const { three, four: { five }, ...six } = source;',
      'export const [seven, , eight] = list;',
      'export function nine() {}',
      'export abstract class Ten {}',
      'export interface Eleven {}',
      'export type Twelve = 1;',
      'export enum Thirteen {}',
      'export declare namespace Fourteen {}',
      'export default function fifteen() {}',
      'const hidden = 1;',
      'declare function hiddenToo(): void;',
      'run();',
    ]);
    const names = [...exported];

    expect(names).toEqual([
      'one',
      'two',
      'three',
      'five',
      'six',
      'seven',
      'eight',
      'nine',
      'Ten',
      'Eleven',
      'Twelve',
      'Thirteen',
      'Fourteen',
    ]);
  });

  it('reads the names an export list gives, a namespace among them, and every `export *`', () => {
    const { exported, starSpecifiers } = namesOf([
      'export { one, two as three };',
      'export { four } from \'./four\';',
      'export * as five from \'./five\';',
      'export * from \'./six\';',
      'export type * from \'seven\';',
    ]);
    const names = [...exported];

    expect(names).toEqual([
      'one',
      'three',
      'four',
      'five',
    ]);

    expect(starSpecifiers).toEqual(['./six', 'seven']);
  });

  it('takes the source name of every named import and re-export, a type one too, and no default', () => {
    const taken = takenOf([
      'import \'./bare\';',
      'import whole from \'./whole\';',
      'import * as all from \'./all\';',
      'import mixed, { one, two as other, default as three } from \'./named\';',
      'import type { Four } from \'./types\';',
      'import { type Five } from \'./types\';',
      'export { six as seven } from \'./six\';',
      'export { one };',
      'export * from \'./star\';',
    ]);

    expect(taken).toEqual([
      'one from ./named',
      'two from ./named',
      'Four from ./types',
      'Five from ./types',
      'six from ./six',
    ]);
  });

  it('takes the names picked off a module loaded in place, at any depth', () => {
    const taken = takenOf([
      'const { one, two: other, ...rest } = await import(\'./dynamic\');',
      'beforeAll(() => {',
      '  const { three } = jest.requireActual<typeof Data>(\'@lib/data\');',
      '});',
      'const { four } = await vi.importActual(\'./actual\');',
      'import(\'./later\').then(({ five }) => {',
      '  five();',
      '});',
    ]);

    expect(taken).toEqual([
      'one from ./dynamic',
      'two from ./dynamic',
      'three from @lib/data',
      'four from ./actual',
      'five from ./later',
    ]);
  });

  it('takes nothing from what loads no module, or names it with no plain string', () => {
    const taken = takenOf([
      'const { one } = source;',
      'const { two } = await load(\'./two\');',
      'const { three } = jest.fn(\'./three\');',
      'const { four } = await import(path);',
      'const { \'five\': five } = await import(\'./five\');',
      'const six = await import(\'./six\');',
      'for (const { seven } of list) {}',
      'import(\'./eight\').then((loaded) => loaded.eight);',
      'import(\'./nine\').then(() => {});',
      'import(\'./ten\').then(start);',
      'list.sort();',
    ]);

    expect(taken).toEqual([]);
  });

  it.each([
    [
      'both scripts of a Vue component',
      'src/App.vue',
      [
        '<template>',
        'export const early = 1',
        '</template>',
        '<script lang="ts">',
        'export interface Props {}',
        '</script>',
        '<script setup lang="ts">',
        'import { a } from \'./a\';',
        '</script>',
        '<template>',
        'export const no = 1',
        '</template>',
      ].join('\n'),
    ],
    [
      'both scripts of a Svelte component',
      'src/App.svelte',
      [
        '<script module lang="ts">export type Props = 1 // one</script>',
        '<script lang="ts">import { a } from \'./a\';</script>',
      ].join('\n'),
    ],
    [
      'the frontmatter and the scripts of an Astro component',
      'src/App.astro',
      [
        '---',
        'export interface Props {}',
        '---',
        'export const no = 1',
        '---',
        '<script>',
        'import { a } from \'./a\';',
        '</script>',
      ].join('\n'),
    ],
    [
      'a module named after a component',
      'src/App.vue.ts',
      'export type Props = 1;\nimport { a } from \'./a\';',
    ],
  ])('reads %s', (_name, path, text) => {
    const { exported, taken } = moduleNamesOf({
      path,
      text,
    });
    const names = [...exported];

    expect(names).toEqual(['Props']);
    expect(taken).toEqual([{ specifier: './a', name: 'a' }]);
  });
});
