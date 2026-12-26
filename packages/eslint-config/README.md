# @linteljs/eslint-config

[![Build Status](https://img.shields.io/github/actions/workflow/status/Faran52/linteljs/ci.yml?branch=main&logo=github&style=for-the-badge)](https://github.com/Faran52/linteljs/actions/workflows/ci.yml)
[![Coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FFaran52%2Flinteljs%2Fbadges%2Fcoverage.json&style=for-the-badge)](https://github.com/Faran52/linteljs/actions/workflows/ci.yml?query=branch%3Amain)
[![npm](https://img.shields.io/npm/v/@linteljs/eslint-config.svg?style=for-the-badge)](https://www.npmjs.com/package/@linteljs/eslint-config)
[![Node](https://img.shields.io/node/v/@linteljs/eslint-config?style=for-the-badge)](https://www.npmjs.com/package/@linteljs/eslint-config)

Composable ESLint flat-config layers for TypeScript projects. Use `linteljs` when you want the shared
layer order without hand-writing the stack.

<details open>
<summary>npm</summary>

```sh
npm install --save-dev @linteljs/eslint-config eslint typescript jiti
```

</details>

<details>
<summary>pnpm</summary>

```sh
pnpm add -D @linteljs/eslint-config eslint typescript jiti
```

</details>

<details>
<summary>yarn</summary>

```sh
yarn add -D @linteljs/eslint-config eslint typescript jiti
```

</details>

<details>
<summary>bun</summary>

```sh
bun add -d @linteljs/eslint-config eslint typescript jiti
```

</details>

It needs Node `^22.13.0 || >=24`, ESLint 10 or later, and TypeScript 5.0 up to 6.0, the range the bundled
typescript-eslint supports. ESLint loads a TypeScript config through jiti.

```ts
// eslint.config.ts
import { linteljs } from '@linteljs/eslint-config';

const config = await linteljs({
  root: import.meta.dirname,
  framework: 'react',
  testing: 'vitest',
});

export default config;
```

`linteljs` returns a flat-config array. Hand it your own blocks after the options, or spread it and add them
after, to override a rule or scope an exception:

```ts
const config = await linteljs({ framework: 'react' }, { rules: { 'no-console': 'off' } });
```

Their `rules` are typed: every rule a layer can load completes by name, and its options are checked against the
rule's schema. A rule from a plugin you add yourself is accepted unchecked. The type is exported as `Rules`.

## Options

The options are named after the answers `@linteljs/create` asks. Each is off unless you set it, except
`typescript`, which is on unless you set it to `false`. An unknown option, or a value an option does not take,
throws and names the closest one (`unknown option 'framwork'. Did you mean 'framework'?`). An option whose layer
needs an optional peer that is not installed throws, naming the option, the package and the command that installs
it (`pnpm add -D eslint-plugin-solid`). The package manager is the one the nearest folder names, from
`root` up to the repository's own, by `packageManager` in its `package.json` or else by its lockfile, so a project
inside a workspace gets the workspace's. Where no folder names one it is the one that ran ESLint, else npm.

| Option | Effect |
| --- | --- |
| `framework` | `react`, `vue`, `solid`, `angular`, `svelte`, `next`, `nuxt`, `sveltekit`, `analog`, `expo`, `astro` or `vite-crx`, with its UI rules. `next` brings the React layer and `nuxt` the Vue layer under their own; `sveltekit` is the Svelte layer and `analog` the Angular one. `expo` is the React Native layer alone: React without the web accessibility preset. `astro` adds Astro rules for `.astro` templates and widens `base` to them. |
| `islands` | The UI frameworks an `astro` project hosts (any of `react`, `vue`, `solid`, `svelte`, `angular`) or the one a `vite-crx` extension uses. Each adds its framework layer. Any other `framework` throws, as does a second `vite-crx` island or an `angular` one, and `react` beside `solid`: `@linteljs/prefer-destructured-props` and `solid/no-destructure` ask for opposite code. |
| `typescript` | The TypeScript layer, on by default. `false` turns it off for a JavaScript project. |
| `testing` | `vitest` or `jest`: rules for `*.test.*` and `*.spec.*` files from the runner's plugin (React Native on `jest-expo`). |
| `e2e` | `playwright`: Playwright rules for `*.e2e.*` files and anything under `e2e/`. |
| `stories` | `storybook`: Storybook rules for `*.stories.*` script files and `.storybook/main.*`. |
| `html` | `true` enables the HTML layer. Angular, as the framework or an island, throws: its layer lints every `.html`. |
| `router`, `data` | `tanstack-router`, `tanstack-query`: that library's layer. |
| `styling` | `tailwind` or `stylex`: that library's layer. |
| `tailwind` | `{ entryPoint }`, beside `styling: 'tailwind'`: the path to the CSS file that contains `@import "tailwindcss"`. |
| `aliasExempt`, `enforceRelativeImports` | Options of `@linteljs/prefer-alias`, passed to the TypeScript layer. Ignored unless `typescript` is on. |
| `root`, `tsconfig`, `gitignore`, `ignores`, `naming`, `folderNaming`, `resolver` | Passed through to `base` under the same names. |

Without an `entryPoint`, the Tailwind rules only reason about Tailwind's default theme. Point it at the
project stylesheet so the project's own tokens sort into the right group.

`frameworkGroup` is intentionally not a public option here. The composer reads it from the framework layers so
import sorting stays aligned with the frameworks that loaded it.

## Layer order

The composer applies the layers in this order: base, TypeScript, framework, library, testing, end-to-end,
stories, HTML, then Astro, then the configs you hand `linteljs` after its options.
Framework layers override shared layers. Vue and Svelte must come after TypeScript so their top-level parsers
can nest the TypeScript parser correctly. Astro is last for the same reason: it sets its own top-level parser for
`.astro` files, and any layer placed after it that carries a parser with no `files` glob would replace it.

`next()` and `nuxt()` stack on another layer: React comes first, then Next, and Vue first, then Nuxt. Angular
owns its template processing, so a generated Angular project does not add `html()`.

## Compose layers yourself

Use subpaths when the composer is not enough. Import only the layers you need, so you install only their peers.

```js
import base from '@linteljs/eslint-config/base';
import typescript from '@linteljs/eslint-config/typescript';
import react, { reactGroup } from '@linteljs/eslint-config/react';

export default [
  ...base({ root: import.meta.dirname, frameworkGroup: reactGroup }),
  ...typescript(),
  ...react(),
];
```

Apply the same order yourself. The root export carries `linteljs`, the shared file globs and the types, no
layer, so importing it loads no optional peer.

## Layers

| Export | Subpath | Purpose | Optional peers to install |
| --- | --- | --- | --- |
| `linteljs(options?, ...configs)` | `.` | Loads requested layers, orders them, and appends `configs`. | Those of the layers it loads. |
| `base(options?)` | `/base` | `@stylistic` layout, `import-x` module checks, import sorting, unused imports, file and folder naming, sonarjs, size caps, no magic numbers outside tests and config, at most three operators in one expression outside tests, `@linteljs/name-before-use`, `prefer-destructuring`, and the plugin's `recommended`. It works for JavaScript on its own. It extends the plugin's five TypeScript-only rules to `.vue` and `.svelte` files. The four React rules outside `recommended` arrive with `react()`, and `no-duplicate-jsx-props` with `solid()` too. | None. Its plugins are dependencies of this package. |
| `typescript(options?)` | `/typescript` | typescript-eslint's `strictTypeChecked` and `stylisticTypeChecked`, `parameter-properties` (class properties only), its own `prefer-destructuring` in place of the core rule, and `@linteljs/prefer-alias`, which takes `aliasExempt` and `enforceRelativeImports`. JavaScript and HTML files get an untyped tail. | None beyond `typescript`. |
| `vitest()` | `/vitest` | Vitest recommended rules for test files. | `@vitest/eslint-plugin` |
| `jest()` | `/jest` | Jest recommended rules and globals for test files. | `eslint-plugin-jest` |
| `playwright()` | `/playwright` | Playwright recommended rules for `*.e2e.*` files and `e2e/`. | `eslint-plugin-playwright` |
| `storybook()` | `/storybook` | Storybook recommended rules for story files and `.storybook/main.*`. | `eslint-plugin-storybook` |
| `html()` | `/html` | HTML rules with its own parser. | `@html-eslint/eslint-plugin`, `@html-eslint/parser` |
| `astro()` | `/astro` | `.astro` template rules and accessibility, with its own parser. A file type, so it stacks with a framework layer rather than replacing one. | `eslint-plugin-astro`, `eslint-plugin-jsx-a11y-x` |
| `react()` | `/react` | `@eslint-react` with its stricter rules, React Hooks, JSX accessibility, the four `@eslint-react` DOM rules (`<button>` type, `<iframe>` sandbox, unsafe `target="_blank"`, `javascript:` URLs), sonarjs's React rules, and Lintel React rules. | `@eslint-react/eslint-plugin`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y-x` |
| `next()` | `/next` | Next's `core-web-vitals` rules, composed after `react()`, which brings the DOM rules. | `@next/eslint-plugin-next`, plus the peers of `react()`. |
| `reactNative()` | `/react-native` | React and React Hooks as `react()` has them, with this plugin's five React Native accessibility rules in place of JSX accessibility and the four DOM rules. | `@eslint-react/eslint-plugin`, `eslint-plugin-react-hooks` |
| `vue()` | `/vue` | Vue recommended rules and template accessibility, with TypeScript nested in the SFC parser. | `eslint-plugin-vue`, `vue-eslint-parser`, `eslint-plugin-vuejs-accessibility` |
| `nuxt()` | `/nuxt` | Turns `vue/multi-word-component-names` off for pages, layouts, `app.vue` and `error.vue`, whose names Nuxt reads. Composed after `vue()`. | Those of `vue()`. |
| `svelte()` | `/svelte` | Svelte recommended rules with the same parser arrangement. Accessibility is the compiler's, reported by `svelte-check --fail-on-warnings`, not this layer's. | `eslint-plugin-svelte` |
| `solid({ root })` | `/solid` | The plugin's Solid 2 rules, or its Solid 1 rules where `root` has `solid-js` 1 installed, JSX accessibility, and `sonarjs/jsx-no-leaked-render`, which needs `typescript()` beside it. | `eslint-plugin-solid`, `eslint-plugin-jsx-a11y-x` |
| `angular()` | `/angular` | Angular TypeScript rules, plus template rules and template accessibility. | `angular-eslint` |
| `tanstackQuery()` | `/tanstack-query` | TanStack Query recommended rules. | `@tanstack/eslint-plugin-query` |
| `tanstackRouter()` | `/tanstack-router` | TanStack Router recommended rules. | `@tanstack/eslint-plugin-router` |
| `tailwind(entryPoint?, templates?)` | `/tailwind` | better-tailwindcss's `recommended`: class order, line wrapping, and duplicate, conflicting, deprecated and non-canonical classes. Scripts, SFCs and `.astro` files, and the globs in `templates`: `['**/*.html']` beside `angular()`, as the composer does. In `*.styles.ts`, a class string may run past `base`'s 120-column limit; the code around it may not. | `eslint-plugin-better-tailwindcss` |
| `stylex()` | `/stylex` | StyleX style validation, including a ban on the shorthands StyleX compiles to no CSS, plus multi-value shorthands, unused styles, legacy pseudo-class keys, `className` or `style` beside `stylex.props`, and tokens outside a `.stylex.ts` file. | `@stylexjs/eslint-plugin` |

A framework layer ignores the build output its framework's own config ignores: `next()` `.next/**`, `out/**`,
`build/**` and `next-env.d.ts`; `nuxt()` `.nuxt/**`, `.output/**` and `dist/**`; `reactNative()`
`android/app/build/**`, and `linteljs({ framework: 'expo' })` `dist/*` on top; `react()`, `vue()` and `solid()`
`dist/**`. `linteljs({ framework: 'vite-crx' })` ignores `dist/**`.

## Base options

```ts
interface BaseOptions {
  root?: string;
  tsconfig?: string;
  gitignore?: boolean;
  ignores?: string[];
  naming?: NamingMap;
  folderNaming?: NamingMap;
  frameworkGroup?: string[];
  resolver?: {
    project?: string;
    conditionNames?: string[];
    noWarnOnMultipleProjects?: boolean;
  };
  astro?: boolean;
}
```

Pass `root: import.meta.dirname`. `base` reads two files there and nowhere else, never `process.cwd()`: the
`.gitignore`, whose entries become ESLint ignores (`gitignore: false` skips it), and `tsconfig.json`, whose
`paths` (followed through `extends` and `references`) name the alias import-sort groups. `tsconfig` names another
file to start from, resolved against `root` (`tsconfig: 'tsconfig.app.json'`), and the import resolver reads it too;
`tsconfig` without `root` throws. Without `root` it reads neither file. Set `resolver.project` when the resolver should
read another tsconfig than that one, or than the one it finds from the working directory when `tsconfig` is unset;
it wins over `tsconfig`. Set `resolver.conditionNames` to override the export-map conditions the
resolver reads in, and `resolver.noWarnOnMultipleProjects` to silence the resolver's notice when `project` is a
glob matching more than one tsconfig. Set `astro` to give the frontmatter and template of a `.astro` file every
rule a script gets; the composer sets it for `framework: 'astro'`, and a hand-composed config sets it beside
`astro()`, which supplies the parser.

## Import order

`simple-import-sort` groups imports in this order, one blank line between groups:

1. Node built-ins (`node:*`, `fs`, `path`).
2. The framework's own packages, from the framework layer.
3. Other packages.
4. Your aliases, in dependency order. Each bucket appears only when the tsconfig `paths` declare one of its aliases:
   `@config`, `@typings`, `@styles`; then `@lib`, `@store`, `@services`, `@providers`, `@apis`, `@utils`,
   `@i18n`; then `@hooks`, `@composables`, `@primitives`; then `@ui`, `@features`, `@components`; then `@mocks`.
5. Any other alias you declare, in one group.
6. Parent imports, then sibling imports.
7. `import type` lines.
8. Stylesheets (`.css`, `.scss`).

## Why these layers exist

`base` uses `import-x`'s TypeScript settings rather than a hand-written replacement. Those settings tell the
resolver which parser handles the file it resolved. Without them, `import-x/no-cycle` can miss cycles in
TypeScript files.

Vue turns off `@typescript-eslint/no-unsafe-argument` and `@typescript-eslint/no-unsafe-assignment` for `*.ts`
files only. TypeScript cannot resolve an SFC import there without Vue's tsserver plugin, while `vue-tsc
--noEmit` checks the same seam. SFC scripts remain covered by the nested parser.

## Development

```bash
pnpm build
pnpm typecheck
pnpm smoke
```

`pnpm smoke` packs the package and imports every export subpath, which catches an exports entry that builds but
fails for a consumer.

## License

MIT
