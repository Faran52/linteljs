import {
  astroRuleTester,
  svelteRuleTester,
  tsRuleTester,
  vueRuleTester,
} from '@mocks/ruleTesters';

import { interfaceOrder } from './interfaceOrderRule.ts';

tsRuleTester.run('interface-order', interfaceOrder, {
  valid: [
    '',
    'const value = 1;',
    'interface Alpha {\n  first: string;\n}',
    'type Alpha = string;\ntype Bravo = number;',
    "import { thing } from 'mod';\n\ntype Alpha = string;\n\nconst value = thing;",
    `import { thing } from 'mod';

interface Alpha {
  first: string;
}

export type Bravo = number;

const value = thing;`,

    "import { thing } from 'mod';\n\ntype Alpha = string;",
    "const SIZES = ['small'] as const;",
    "type Size = (typeof SIZES)[number];\n\nconst SIZES = ['small'] as const;",

    'const value = 1;\n\nexport default interface Alpha {\n  first: string;\n}',
    'const value = 1;\n\nexport const other = 2;',

    'type Alpha = string;\ntype Bravo = number;\ntype Charlie = boolean;',
  ],
  invalid: [
    {
      code: 'const value = 1;\n\ninterface Alpha {\n  first: string;\n  \n  second: string;\n}\n',
      output: 'interface Alpha {\n  first: string;\n\n  second: string;\n}\n\nconst value = 1;\n',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const value = 1;\n\ninterface Alpha {\n  first: string;  \n}\n',
      output: 'interface Alpha {\n  first: string;  \n}\n\nconst value = 1;\n',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const value = 1;\n\ninterface Alpha {\n  first: string;\n  \n  second: string;\n}\n',
      options: [{ trimBlankLines: false }],
      output: 'interface Alpha {\n  first: string;\n  \n  second: string;\n}\n\nconst value = 1;\n',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: "import { thing } from 'mod';\n\nconst value = thing;\n\ntype Alpha = string;\n\nthing();\n",
      output: "import { thing } from 'mod';\n\ntype Alpha = string;\n\nconst value = thing;\n\nthing();\n",
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: "'use client';\n\nconst value = 1;\n\ntype Alpha = string;",
      output: "'use client';\n\ntype Alpha = string;\n\nconst value = 1;",
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: "'use strict';\n\nconst value = 1;\n\ntype Alpha = string;",
      output: "'use strict';\n\ntype Alpha = string;\n\nconst value = 1;",
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const value = 1; // why it is one\n\ntype Alpha = string;',
      output: 'type Alpha = string;\n\nconst value = 1; // why it is one',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: '// explains value\nconst value = 1;\n\ntype Alpha = string;',
      output: 'type Alpha = string;\n\n// explains value\nconst value = 1;',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const value = 1;\n\ninterface Shape {\n  /** the first */\n  alpha: string;\n}',
      output: 'interface Shape {\n  /** the first */\n  alpha: string;\n}\n\nconst value = 1;',
      errors: [{ messageId: 'moveAfterImports' }],
    },

    {
      code: 'const value = 1;\n\ntype Alpha = string;',
      output: 'type Alpha = string;\n\nconst value = 1;',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: '@Injectable({ root: true })\nexport class Service {}\n\nexport interface Post {\n  id: number;\n}',
      output: 'export interface Post {\n  id: number;\n}\n\n@Injectable({ root: true })\nexport class Service {}',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: '/** the panel */\n@Component({})\n@Other()\nexport default class Panel {}\n\ntype Alpha = string;',
      output: 'type Alpha = string;\n\n/** the panel */\n@Component({})\n@Other()\nexport default class Panel {}',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: '@Component({})\nclass Panel {}\n\ntype Alpha = string;',
      output: 'type Alpha = string;\n\n@Component({})\nclass Panel {}',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'export @Component({}) class Panel {}\n\ntype Alpha = string;',
      output: 'type Alpha = string;\n\nexport @Component({}) class Panel {}',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      // An export list carries `declaration: null`.
      code: "export { run } from './run';\n\ntype Alpha = string;",
      output: "type Alpha = string;\n\nexport { run } from './run';",
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'run();\n\ntype Alpha = string;',
      output: 'type Alpha = string;\n\nrun();',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: "import { thing } from 'mod';\n\nconst value = thing;\n\ntype Alpha = string;",
      output: "import { thing } from 'mod';\n\ntype Alpha = string;\n\nconst value = thing;",
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: `import { thing } from 'mod';
import { more } from 'other';

const value = thing;

type Alpha = string;`,
      output: `import { thing } from 'mod';
import { more } from 'other';

type Alpha = string;

const value = thing;`,
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: "import { thing } from 'mod';\n\nconst value = thing;\n\ninterface Alpha {\n  first: string;\n}",
      output: "import { thing } from 'mod';\n\ninterface Alpha {\n  first: string;\n}\n\nconst value = thing;",
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: "import { thing } from 'mod';\n\nconst value = thing;\n\nexport type Alpha = string;",
      output: "import { thing } from 'mod';\n\nexport type Alpha = string;\n\nconst value = thing;",
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const value = 1;\n\ntype Alpha = string;\n\ntype Bravo = number;',
      output: 'type Alpha = string;\n\ntype Bravo = number;\n\nconst value = 1;',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: "import { thing } from 'mod';\n\ntype Alpha = string;\n\nconst value = thing;\n\ntype Bravo = number;",
      output: "import { thing } from 'mod';\n\ntype Alpha = string;\n\ntype Bravo = number;\n\nconst value = thing;",
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const value = 1;\n\n// what this models\ntype Alpha = string;',
      output: '// what this models\ntype Alpha = string;\n\nconst value = 1;',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const value = 1;\n\ntype Alpha = string; // keep',
      output: 'type Alpha = string; // keep\n\nconst value = 1;',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const value = 1;\n\ntype Alpha = string; // one\n\ntype Bravo = number; // two',
      output: 'type Alpha = string; // one\n\ntype Bravo = number; // two\n\nconst value = 1;',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: "import { thing } from 'mod'; // note\n\nconst value = thing;\n\ntype Alpha = string;",
      output: "import { thing } from 'mod'; // note\n\ntype Alpha = string;\n\nconst value = thing;",
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const value = 1;\n\ntype Alpha = string;\n// unrelated tail',
      output: 'type Alpha = string;\n\nconst value = 1;\n// unrelated tail',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: "const SIZES = ['small'] as const;\n\ntype Size = (typeof SIZES)[number];",
      output: "type Size = (typeof SIZES)[number];\n\nconst SIZES = ['small'] as const;",
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'enum Colour {\n  Red\n}\n\ntype Shade = typeof Colour;',
      output: 'type Shade = typeof Colour;\n\nenum Colour {\n  Red\n}',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'class Service {}\n\ntype Instance = InstanceType<typeof Service>;',
      output: 'type Instance = InstanceType<typeof Service>;\n\nclass Service {}',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      // A whitespace line inside a template literal type is part of the type, so it moves untrimmed.
      code: 'const value = 1;\n\ntype Pad = `a\n  \nb`;\n',
      output: 'type Pad = `a\n  \nb`;\n\nconst value = 1;\n',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const value = 1;\r\n\r\ninterface Alpha {\r\n  first: string;\r\n  \r\n}\r\n',
      output: 'interface Alpha {\r\n  first: string;\r\n\r\n}\r\n\r\nconst value = 1;\r\n',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const value = 1;\n\nexport type Alpha = string;\nexport interface Bravo {\n\tfirst: Alpha;\n}\n',
      output: 'export type Alpha = string;\n\nexport interface Bravo {\n\tfirst: Alpha;\n}\n\nconst value = 1;\n',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: '#!/usr/bin/env node\nconst x: number = 1;\ninterface A { a: 1 }',
      output: '#!/usr/bin/env node\n\ninterface A { a: 1 }\n\nconst x: number = 1;',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: '// @ts-nocheck\nconst x = 1;\ntype A = 1;',
      output: '// @ts-nocheck\n\ntype A = 1;\n\nconst x = 1;',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: '/// <reference types="node" />\n// the limit\nconst x = 1;\ntype A = 1;',
      output: '/// <reference types="node" />\n\ntype A = 1;\n\n// the limit\nconst x = 1;',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: '/* eslint-disable no-console */\nconst x = 1;\ntype A = 1;',
      output: '/* eslint-disable no-console */\n\ntype A = 1;\n\nconst x = 1;',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: '// eslint-disable-next-line no-console\nconsole.log(1);\ntype A = 1;',
      output: 'type A = 1;\n\n// eslint-disable-next-line no-console\nconsole.log(1);',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: '/* Copyright (c) 2024 Ada */\n/** the limit */\nconst x = 1;\ntype A = 1;',
      output: '/* Copyright (c) 2024 Ada */\n\ntype A = 1;\n\n/** the limit */\nconst x = 1;',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: '// Copyright 2024 Ada\n// All rights reserved.\nconst x = 1;\ntype A = 1;',
      output: '// Copyright 2024 Ada\n// All rights reserved.\n\ntype A = 1;\n\nconst x = 1;',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: '/** the limit */\n// Copyright 2024 Ada\n/** more */\nconst x = 1;\ntype A = 1;',
      output: '/** the limit */\n// Copyright 2024 Ada\n\ntype A = 1;\n\n/** more */\nconst x = 1;',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: '/* what this file is for */\n\n// the limit\nconst x = 1;\ntype A = 1;',
      output: '/* what this file is for */\n\ntype A = 1;\n\n// the limit\nconst x = 1;',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const x = 1\ntype A = 1\n;[1].map(f)',
      output: 'type A = 1\n\nconst x = 1\n;[1].map(f)',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const x = 1\ntype A = 1 // note\n;[1].map(f)',
      output: 'type A = 1 // note\n\nconst x = 1\n;[1].map(f)',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const x = 1\ntype A = 1;\n[1].map(f)',
      output: 'type A = 1\n\nconst x = 1;\n[1].map(f)',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const x = 1\ntype A = 1;\ntype B = 2;\n(f)()',
      output: 'type A = 1;\n\ntype B = 2\n\nconst x = 1;\n(f)()',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const x = 1\ntype A = 1; f()',
      output: 'type A = 1\n\nconst x = 1; f()',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const x = 1\ntype A = 1\n++y',
      output: 'type A = 1\n\nconst x = 1\n++y',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'f()\nconst x = 1;\ntype A = 1;\n[1].map(f)',
      output: 'type A = 1;\n\nf()\nconst x = 1;\n[1].map(f)',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: "import f from 'f'\n;[1].map(f)\ntype A = 1",
      output: "import f from 'f'\n\ntype A = 1\n;[1].map(f)",
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const x = 1\ninterface A { a: 1 }\n[1].map(f)',
      output: null,
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const x = 1\ntype A = 1; // note\n[1].map(f)',
      output: null,
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const x = 1\ntype A = 1;\ninterface B { b: 1 }\n[1].map(f)',
      output: null,
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const x = 1\ntype A = 1;\n[1].map(f);',
      output: 'type A = 1\n\nconst x = 1;\n[1].map(f);',
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: 'const x = 1\ntype A = 1;\n-x',
      output: 'type A = 1\n\nconst x = 1;\n-x',
      errors: [{ messageId: 'moveAfterImports' }],
    },
  ],
});

const HEADERS = [
  '// @ts-check',
  '//@ts-nocheck',
  '/// <reference path="./globals.d.ts" />',
  '///<reference lib="dom" />',
  '/*eslint-disable no-console*/',
  '/* eslint-enable no-console */',
  '/** @jest-config-loader ts-node */',
  '/** @jsxImportSource preact */',
  '// @vitest-environment',
  '/*! widget 1.0.0 */',
  '/** @license MIT */',
  '/** @licence MIT */',
  '/** @copyright Ada */',
  '/** @file Reads the queue. */',
  '/** @fileoverview Reads the queue. */',
  '/** @module queue */',
  '/** @packageDocumentation */',
  '/** @preserve */',
  '// SPDX-License-Identifier: MIT',
  '// Copyright © Ada',
  '// COPYRIGHT  (C) Ada',
];

const STATEMENT_COMMENTS = [
  '// see @ts-nocheck',
  '// @ts-checked elsewhere',
  '// eslint-disable-next-line no-console',
  '// not eslint-disable',
  '// the / <div>',
  '// @filename is read from here',
  '// copyright line of the footer',
  '// wait! this one is read twice',
];

const moveErrors = [{ messageId: 'moveAfterImports' }];

tsRuleTester.run('interface-order: the comment above the first statement', interfaceOrder, {
  valid: [],
  invalid: [
    ...HEADERS
      .map((comment) => {
        const sample = {
          code: `${comment}\nconst value = 1;\ntype Alpha = string;`,
          output: `${comment}\n\ntype Alpha = string;\n\nconst value = 1;`,
          errors: moveErrors,
        };

        return sample;
      }),
    ...STATEMENT_COMMENTS
      .map((comment) => {
        const sample = {
          code: `${comment}\nconst value = 1;\ntype Alpha = string;`,
          output: `type Alpha = string;\n\n${comment}\nconst value = 1;`,
          errors: moveErrors,
        };

        return sample;
      }),
  ],
});

const component = (...script: string[]): string => {
  const indented = script
    .map((line) => {
      return line === '' ? '' : `  ${line}`;
    });
  const lines = [
    '<script lang="ts">',
    ...indented,
    '</script>',
    '',
    '<p>{count}</p>',
    '',
  ];

  return lines.join('\n');
};

svelteRuleTester.run('interface-order: svelte', interfaceOrder, {
  valid: [
    {
      code: component("import { onMount } from 'svelte';", '', 'interface Row { id: number }', '', 'onMount(() => 1);'),
      filename: 'Rows.svelte',
    },
  ],
  invalid: [
    {
      code: component(
        "import { onMount } from 'svelte';",
        '',
        'const count = 1;',
        '',
        'interface Row { id: number }',
        '',
        'onMount(() => count);',
      ),
      filename: 'Rows.svelte',
      output: component(
        "import { onMount } from 'svelte';",
        '',
        'interface Row { id: number }',
        '',
        'const count = 1;',
        '',
        'onMount(() => count);',
      ),
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      code: [
        '<script context="module" lang="ts">',
        '  export const limit = 3;',
        '  export interface Row { id: number }',
        '</script>',
        '',
        '<script lang="ts">',
        '  let rows = [];',
        '  type Id = number;',
        '</script>',
        '',
      ].join('\n'),
      filename: 'Two.svelte',
      output: [
        '<script context="module" lang="ts">',
        '  export interface Row { id: number }',
        '',
        '  export const limit = 3;',
        '</script>',
        '',
        '<script lang="ts">',
        '  type Id = number;',
        '',
        '  let rows = [];',
        '</script>',
        '',
      ].join('\n'),
      errors: [{ messageId: 'moveAfterImports' }, { messageId: 'moveAfterImports' }],
    },
  ],
});

vueRuleTester.run('interface-order: vue', interfaceOrder, {
  valid: [
    {
      code: [
        '<script lang="ts">',
        'export const limit = 3;',
        '</script>',
        '',
        '<script setup lang="ts">',
        'interface Row { id: number }',
        '',
        'const rows: Row[] = [];',
        '</script>',
        '',
      ].join('\n'),
      filename: 'Rows.vue',
    },
  ],
  invalid: [
    {
      code: [
        '<script lang="ts">',
        'export const limit = 3;',
        '// trailing note',
        '</script>',
        '',
        '<script setup lang="ts">',
        'const rows = [limit];',
        '',
        'interface Row { id: number }',
        '</script>',
        '',
      ].join('\n'),
      filename: 'Rows.vue',
      output: [
        '<script lang="ts">',
        'export const limit = 3;',
        '// trailing note',
        '</script>',
        '',
        '<script setup lang="ts">',
        'interface Row { id: number }',
        '',
        'const rows = [limit];',
        '</script>',
        '',
      ].join('\n'),
      errors: [{ messageId: 'moveAfterImports' }],
    },
    {
      // Markup sits before the comment and only whitespace after it: one markup gap splits the blocks.
      code: [
        '<script lang="ts">',
        'export const limit = 3;',
        '</script>',
        '',
        '<script setup lang="ts">',
        '// rows note',
        'const rows = [limit];',
        '',
        'interface Row { id: number }',
        '</script>',
        '',
      ].join('\n'),
      filename: 'Rows.vue',
      output: [
        '<script lang="ts">',
        'export const limit = 3;',
        '</script>',
        '',
        '<script setup lang="ts">',
        'interface Row { id: number }',
        '',
        '// rows note',
        'const rows = [limit];',
        '</script>',
        '',
      ].join('\n'),
      errors: [{ messageId: 'moveAfterImports' }],
    },
  ],
});

astroRuleTester.run('interface-order: astro', interfaceOrder, {
  valid: [],
  invalid: [
    {
      code: [
        '---',
        "import Layout from '../layouts/Layout.astro';",
        '',
        'const { title } = Astro.props;',
        '',
        'interface Props { title: string }',
        '---',
        '',
        '<Layout title={title} />',
        '',
      ].join('\n'),
      filename: 'index.astro',
      output: [
        '---',
        "import Layout from '../layouts/Layout.astro';",
        '',
        'interface Props { title: string }',
        '',
        'const { title } = Astro.props;',
        '---',
        '',
        '<Layout title={title} />',
        '',
      ].join('\n'),
      errors: [{ messageId: 'moveAfterImports' }],
    },
  ],
});
