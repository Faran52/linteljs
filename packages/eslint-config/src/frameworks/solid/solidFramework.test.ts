import {
  isIgnored,
  LEAKED_RENDER_FIXTURE,
  ownBlockNames,
  ruleEntryFor,
  ruleIdsFor,
  ruleIdsForFile,
  sortsAheadOfPackages,
  startsWith,
} from '@mocks/lintText';
import { layerWithoutConfig } from '@mocks/presets';
import { rootWithSolid } from '@mocks/solidRoot';
import {
  describe,
  expect,
  it,
} from 'vitest';

import base from '../../layers/base/baseLayer';
import typescript from '../../layers/typescript/typescriptLayer';

import solid, { solidGroup } from './solidFramework';

describe('solid', () => {
  it('reports destructured props, which break reactivity in Solid', async () => {
    const code = 'export const Note = (props) => {\n  const { a } = props;\n\n  return <div>{a}</div>;\n};\n';
    const config = [...base(), ...solid()];
    const ruleIds = await ruleIdsFor(config, code, 'src/pages/Note.tsx');

    const pluginReported = ruleIds.some(startsWith('solid/'));
    expect(pluginReported).toBe(true);
  });

  it('reports an image with no alt text', async () => {
    const code = 'export const Logo = () => {\n  return <img src="/a.png" />;\n};\n';
    const config = [...base(), ...solid()];
    const ruleIds = await ruleIdsFor(config, code, 'src/Logo.tsx');

    expect(ruleIds).toContain('jsx-a11y-x/alt-text');
  });

  it.each([
    ['@stylistic/jsx-self-closing-comp', '<div></div>'],
    ['@stylistic/jsx-pascal-case', '<My_Box />'],
    ['@stylistic/jsx-quotes', "<div class='x' />"],
  ])('reports %s', async (rule, element) => {
    const code = `export const Chip = () => {\n  return ${element};\n};\n`;
    const config = [...base(), ...solid()];
    const ruleIds = await ruleIdsFor(config, code, 'src/components/ui/Chip.tsx');

    expect(ruleIds).toContain(rule);
  });

  it.each([
    ['src/pages/Chip.jsx', true],
    ['src/pages/Chip.js', true],
    ['src/pages/Chip.tsx', false],
  ])('reports a JSX prop named twice on one element in %s: %s, tsc covering .tsx', async (path, reported) => {
    const code = 'export const Chip = () => {\n  return <span class="a" class="b" />;\n};\n';
    const config = [...base(), ...solid()];
    const ruleIds = await ruleIdsFor(config, code, path);
    const hasDuplicate = ruleIds.includes('@linteljs/no-duplicate-jsx-props');

    expect(hasDuplicate).toBe(reported);
  });

  it('stays quiet when a spread sits between two same-named props', async () => {
    const code = 'export const Chip = (props) => {\n'
      + '  return <span class="a" {...props} class="b" />;\n};\n';
    const config = [...base(), ...solid()];
    const ruleIds = await ruleIdsFor(config, code, 'src/pages/Chip.jsx');

    expect(ruleIds).not.toContain(null);

    expect(ruleIds).not.toContain('@linteljs/no-duplicate-jsx-props');
  });

  it('reports a number rendered through &&, which shows a 0', async () => {
    const config = [
      ...base(),
      ...typescript(),
      ...solid(),
    ];
    const ruleIds = await ruleIdsForFile(config, LEAKED_RENDER_FIXTURE);
    const entry = await ruleEntryFor(solid(), 'src/Count.tsx', 'sonarjs/jsx-no-leaked-render');

    expect(ruleIds).toContain('sonarjs/jsx-no-leaked-render');
    const expected = [2];
    expect(entry).toEqual(expected);
  });

  it('leaves the leaked render to the framework, so base alone stays quiet', async () => {
    const config = [...base(), ...typescript()];
    const ruleIds = await ruleIdsForFile(config, LEAKED_RENDER_FIXTURE);

    expect(ruleIds).not.toContain('sonarjs/jsx-no-leaked-render');
  });

  it('runs its linteljs rule without base', async () => {
    const code = 'export const Chip = () => {\n  return <span class="a" class="b" />;\n};\n';

    const ruleIds = await ruleIdsFor(solid(), code, 'src/pages/Chip.jsx');
    expect(ruleIds).toContain('@linteljs/no-duplicate-jsx-props');
  });

  it('parses JSX in .js itself, not through a preset', async () => {
    const code = 'export const Chip = () => {\n  return <span class="a" class="b" />;\n};\n';
    const unparsed = { languageOptions: {} };
    const own = solid()
      .map((block) => {
        const bare = {
          ...block,
          ...unparsed,
        };

        return block.name === 'linteljs/solid/javascript' ? block : bare;
      });

    const ruleIds = await ruleIdsFor(own, code, 'src/pages/Chip.js');
    expect(ruleIds).toContain('@linteljs/no-duplicate-jsx-props');
  });

  it.each([
    'solid-js',
    'solid-js/web',
    '@solidjs/router',
  ])('sorts %s into its own bucket ahead of the packages', async (specifier) => {
    const config = base({ frameworkGroup: solidGroup });
    const actual = await sortsAheadOfPackages(config, specifier);
    expect(actual).toBe(true);
  });

  it('names every block it writes', () => {
    const actual = ownBlockNames(solid());
    const expected = [
      'linteljs/solid/sonarjs',
      'linteljs/solid/rules',
      'linteljs/solid/javascript',
      'linteljs/solid/ignores',
    ];
    expect(actual).toEqual(expected);
  });

  it.each([
    [
      'v2',
      'solid/v2',
      '2.0.6',
    ],
    [
      'flat/typescript',
      'solid/flat/typescript',
      '1.9.21',
    ],
  ])('names %s when eslint-plugin-solid stops publishing it', async (key, label, version) => {
    const root = await rootWithSolid(version);
    const layer = await layerWithoutConfig('eslint-plugin-solid', key, async () => {
      const solidFramework = await import('./solidFramework');

      return () => {
        return solidFramework.solid({ root });
      };
    });

    expect(layer).toThrow(`${label} is not published`);
  });

  it.each([
    ['recommended', 'jsx-a11y-x/recommended'],
  ])('names %s when eslint-plugin-jsx-a11y-x stops publishing it', async (key, label) => {
    const layer = await layerWithoutConfig('eslint-plugin-jsx-a11y-x', key, async () => {
      const solidFramework = await import('./solidFramework');
      return solidFramework.solid;
    });

    expect(layer).toThrow(`${label} is not published`);
  });
});

describe('solid: ignores', () => {
  it.each([
    'dist/app.js',
  ])('ignores the build output %s', async (filePath) => {
    const ignored = await isIgnored(solid(), filePath);
    expect(ignored).toBe(true);
  });

  it('lints the source', async () => {
    const ignored = await isIgnored([...base(), ...solid()], 'src/app.ts');
    expect(ignored).toBe(false);
  });
});

const SOLID_2_ONLY: [string, string][] = [
  ['solid/removed-api', "import { onMount } from 'solid-js';\n\nonMount(() => {\n  document.title = 'a';\n});\n"],
  [
    'solid/no-single-arg-create-effect',
    "import { createEffect } from 'solid-js';\n\ncreateEffect(() => {\n  document.title = 'a';\n});\n",
  ],
  [
    'solid/no-write-in-pure-computation',
    "import { createMemo, createSignal } from 'solid-js';\n\nexport const useDouble = () => {\n"
    + '  const [count, setCount] = createSignal(0);\n\n  return createMemo(() => {\n    setCount(1);\n\n'
    + '    return count() * 2;\n  });\n};\n',
  ],
];

describe('solid: the installed major', () => {
  it.each(SOLID_2_ONLY)('reports %s on Solid 2, and not on Solid 1', async (rule, code) => {
    const current = await rootWithSolid('2.0.6');
    const first = await rootWithSolid('1.9.21');

    const reportedOn = async (root: string | undefined): Promise<boolean> => {
      const ruleIds = await ruleIdsFor(solid({ root }), code, 'src/pages/note.js');

      return ruleIds.includes(rule);
    };

    const onCurrent = await reportedOn(current);
    const onFirst = await reportedOn(first);
    const withoutRoot = await reportedOn(undefined);

    expect(onCurrent).toBe(true);
    expect(onFirst).toBe(false);
    expect(withoutRoot).toBe(true);
  });

  it.each(['2.0.6', '1.9.21'])('leaves an undefined component to TypeScript on Solid %s', async (version) => {
    const root = await rootWithSolid(version);
    const entry = await ruleEntryFor(solid({ root }), 'src/Count.tsx', 'solid/jsx-no-undef');

    expect(entry).toHaveProperty('1.typescriptEnabled', true);
  });
});
