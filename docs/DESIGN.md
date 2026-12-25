# Design

The decisions the code cannot show, and the non-goals. The layers are documented in
`packages/eslint-config/README.md`, the pipeline in `packages/create/README.md`, and each non-obvious mechanism in
a comment beside its code.

## Contents

For a consumer deciding whether to use linteljs:

- [The problem](#the-problem)
- [The goal, and the rule under it](#the-goal-and-the-rule-under-it)
- [Non-goals](#non-goals)

For a rule, layer or target designer:

- [The layers and the rules](#the-layers-and-the-rules)
- [Targets](#targets)
- [The templates](#the-templates)
- [The starter page](#the-starter-page)
- [Project structure](#project-structure)
- [Answers](#answers)
- [Versions](#versions)
- [React Native](#react-native)
- [Package managers](#package-managers)
- [Monorepo layout](#monorepo-layout)
- [What a project owns](#what-a-project-owns)
- [The agent hooks](#the-agent-hooks)
- [Comments](#comments)

For work on this workspace itself:

- [One shape for every ring](#one-shape-for-every-ring)
- [Composed template files, written at build time](#composed-template-files-written-at-build-time)
- [How `check` runs](#how-check-runs)
- [One version per shared dependency](#one-version-per-shared-dependency)
- [Releasing](#releasing)
- [Workspace lint exemptions](#workspace-lint-exemptions)
- [Still open](#still-open)

## The problem

Lint, type, test and agent standards copied by hand into each project drift. Two hand-copied ESLint configs that
were 85% identical had diverged so that one silently never ran `import-x/no-cycle`, and nothing could say which
copy was right.

## The goal, and the rule under it

One command creates a project with the standard applied, one re-applies it to an existing project, and the shared
rules live in a published package so a fix reaches every project on update. Under every decision below: a thing is
spelled once, in one place, and everything else points at it.

- **One token source.** `tokens.css` holds every value; Tailwind's `@theme inline` and StyleX's `defineVars` both
  point at its custom properties.
- **One page, one structure.** The styling answer changes how the starter's elements are styled, never the elements.
- **One file per axis, never per combination.** A file that would vary by two answers is split.
- **One list.** The header's pages and the router's pages are one array; the rings are one list the lint config
  and its suite both read.
- **One rule, one place.** An answer is legal or not by one predicate, which the prompt hides by and the parser
  refuses by.

## Non-goals

Decisions, not omissions. Re-adding any of them needs an argument.

- **No official scaffolder is run.** `@linteljs/create` writes every file from its own templates. A borrowed
  template is a ceiling: every improvement becomes a string patch against someone else's file, and an answer that
  reaches into rendered source has nowhere to land.
- **No drift gate against upstream generators.** The templates follow this repo's principles, not a generator's.
  The end-to-end suite catches a framework change that breaks a project; a framework newly *recommending*
  something is not tracked (a trial run reported 90 paths, almost all demo assets).
- **Latest version of each framework only.** No version matrix. `VERSIONS` in `assemble/build/tree/constants.ts` says what
  latest means; nothing comes from a generator's `package.json`.
- **A project supports the package-manager version it declares, and no other.** After generation, another major
  on PATH, a global config or a mirror is the user's to reconcile. Two managers resolving different versions for
  the same answers, both passing `check`, is accepted.
- **No JavaScript output.** The standard is typed end to end; a JavaScript answer would switch it off under the
  same name. A recorded `typescript: false` is refused, not converted: `parseLinteljsConfig` rejects an unknown
  property, so `sync` and `create --existing` stop before writing. The parser is the one list of known answers.
- **No Prettier.** `@stylistic/eslint-plugin` owns formatting as lint rules.
- **No Stryker in a generated project.** It does not earn its setup in an empty project. This workspace runs it.
  MSW is an answer, not a default ([The api edge](#the-api-edge)).
- **No Emotion or styled-components.**
- **A layer never weakens `base`.** Framework layers add rules. A surviving exemption carries a measurement that
  the tooling forced it. "It would be noisy otherwise" is not a reason.
- **No forked extension framework.** The `webextension` target is Vite plus `@crxjs/vite-plugin`; WXT and
  `vite-plugin-web-extension` bring a layout of their own. The manifest ships with empty `permissions` and
  `host_permissions`: that is the project's security surface, not a template's guess.
- **No browser runner in the extension target.** `web-ext` is 329 packages and 81 MB for one `start` script. Load
  `dist/` unpacked; run `web-ext lint` and `sign` under `npx` when submitting.
- **No bespoke React Native ESLint layer.** `eslint-plugin-react-native` peers `eslint ^9`, and
  `eslint-config-expo` bundles plugins that collide with `base()`. Given up: `no-inline-styles`, `no-raw-text`. See
  [React Native lints as React without the accessibility preset](#react-native-lints-as-react-without-the-accessibility-preset).
- **The plugin, not the framework's config.** `next()` registers `@next/eslint-plugin-next`, not
  `eslint-config-next`, whose bundled `eslint-plugin-react` calls `context.getFilename()`, removed in ESLint 10.
  A Next project stacks on `react()`; `next()` only tells `alt-text` that `next/image` renders an `img`.
- **No bundler choice for Next.** Turbopack is the default and the generated project takes it.
- **No deprecation notice is muted.** Nothing writes `allowedDeprecatedVersions`, and the end-to-end suite never
  asserts on a deprecation: it is true, and muting hides it from the person who could report it.

## The layers and the rules

### What git ignores, ESLint ignores

Flat config reads no `.gitignore`, so `base()` reads the one in `root` through `includeIgnoreFile` rather than a
hand-written conversion of gitignore semantics. Never `process.cwd()`: in a monorepo that is whichever directory
ESLint started from, so one config ignored different files per run. The import-sort alias groups come from the
`paths` of the tsconfig in `root` for the same reason: a second alias list beside the tsconfig drifts. The hardcoded entries stay: a project may not gitignore `dist/`, and
`plugins/linteljs/` is committed on purpose.

### Options named after create's answers, and a missing peer names its install command

`linteljs()` takes the answers `@linteljs/create` asks (`framework`, `islands`, `testing`, `e2e`, `stories`,
`router`, `data`, `styling`), so `@linteljs/create` writes what a standalone user would type and one `framework`
brings the UI rules it runs on (`next` the React layer, `nuxt` the Vue layer). Only `astro` and `vite-crx` host other
frameworks, through `islands`, so no layer is composed twice. A config written in JavaScript has no types to
refuse a misspelling, so every option and enumerated value is checked at runtime and the error names the closest
match. Every load goes through `withPeer`: when Node reports `Cannot find package`, the error names the option,
the package and the install command of the project's manager: the `packageManager` or the lockfile in `root`, else the
`npm_config_user_agent` that ran ESLint, else npm. The peer is never installed for the user.

### Rule names and options are generated, and committed

`eslint-typegen` turns each rule's JSON schema into a type, so the configs handed to `linteljs()` after its options
are checked against every rule `linteljs()` can load: ESLint's own and every plugin, across the fewest option sets that load them all.
`scripts/typegen/typegenScript.ts` writes `src/typegen.d.ts`, and the gate's `typegen` step fails when that changed
the file, so a plugin bump that adds or reshapes a rule lands with its types. `Rules` stays open to any other name,
since a block after the options may add a plugin of its own; a known name still has its options checked.

### Accessibility belongs to the markup, not to a framework

A nameless element is the same defect on every framework, so `react()` and `solid()` enable the `jsx-a11y-x`
`recommended` preset whole (on a real Next project: 31 new rules, zero new findings).

**The plugin is the `-x` fork because of bun.** `eslint-plugin-jsx-a11y` caps its `eslint` peer at 9, and bun has
no way to silence the peer warning (it reads the registry manifest), so the layers take
`eslint-plugin-jsx-a11y-x` at the cost of the `jsx-a11y-x/*` prefix. `eslint-plugin-astro` falls back to the fork,
so no project installs the original.

**The template frameworks get the same floor, by three mechanisms:**

| framework | mechanism | why not the others |
| --- | --- | --- |
| Vue | `eslint-plugin-vuejs-accessibility`, `flat/recommended` | `eslint-plugin-vue` has no a11y rule |
| Angular | `angular-eslint`'s `templateAccessibility` | `templateRecommended` has none about a11y |
| Svelte | `svelte-check --fail-on-warnings` | `eslint-plugin-svelte` v3 has zero; the compiler owns them |

Svelte reports a11y as warnings and `svelte-check` exits 0 on one; drop the flag and the category is gone.

Vue's preset is ordered *ahead* of `linteljs/vue/rules`: placed later, its `**/*.vue` parser entry takes the
`parserOptions` carrying `projectService` with it.

`linteljs/vue/sfc-import-seam` turns `no-unsafe-argument` and `no-unsafe-assignment` off for every `.ts` file in a
Vue or Nuxt project: lint's program reads an SFC import as an error type (Vue starters: 11 findings, all SFC
imports; Nuxt likewise), and `vue-tsc` checks that seam. No glob can name what imports an SFC.

### React Native lints as React without the accessibility preset

The `react-native` layer is `reactCore()`: `react()` less its DOM rules and the `jsx-a11y-x` preset, whose rules key on
lowercase DOM names and cannot fire on `<Image>` or `<Pressable>`. In its place, five `@linteljs/eslint-plugin` rules
read the props React Native announces with, scoped to this layer. They are ours because
`eslint-plugin-react-native-a11y` caps `eslint` at 8 with eslintrc only, and `eslint-plugin-triple-rn-a11y` is one
agency's vendor-prefixed plugin.

**None of the five has a fixer.** A fixer would invent a label or guess a role, silencing the rule and shipping a
control that announces the wrong thing.

### One item per line, object literals included

Every list layout splits at three or more items, one per line, delimiters on their own lines; two or fewer sit on
one line or go fully one per line, and a half-split list is fixed to the second. No rule joins lines. One node, one
owner, one threshold: `member-newline` (objects, patterns, interfaces, type literals), `array-newline`,
`specifier-newline` (import and export lists). Exceptions: `union-newline` splits on what a union holds, and
`chain-call-newline` splits at two calls or one callback with a body. Three rather than two keeps a pair like
`const [value, setValue] = useState(0)` on one line.

The plugin owns objects and arrays because `@stylistic` cannot count: `object-property-newline` splits at two and
misses `{ a: 1,\n  b: 2 }`, and `array-bracket-newline` either joins past `max-len` or accepts a hanging bracket.
So `base` turns `object-property-newline` off and leaves the braces of a one-member list to `list-style`
at its defaults.

JSX props use `jsx-max-props-per-line` `{ maximum: { single: 2, multi: 1 } }`: two props on a line is one idea, a
third is where a reader starts scanning.

### Duplicate JSX props: this plugin's rule, not a dependency

React silently keeps the last of two identical props. `@eslint-react` has no props equivalent and
`eslint-plugin-react` is not installed, so `@linteljs/no-duplicate-jsx-props` lives here, in the React and Solid
layers.

- **Report-only.** Deleting either occurrence guesses which value was meant.
- **A spread resets the count.** The same name on either side of `{...props}` is how a default is offered.

### `no-duplicate-interface` rather than `no-redeclare`

TypeScript silently merges two same-named interfaces in one scope. `no-redeclare` either skips all-interface
merges or also reports the value-and-type companion pattern; `import-x/export` sees exports only.

- **Interface pairs only.** Class merges are `no-unsafe-declaration-merging`'s; other merges are deliberate.
- **One scope per block**, so `declare global`, `declare module` and namespace augmentation stay allowed.
- **Report-only.** Merging the bodies guesses which member wins.

### `no-inline-object-types` and `interface-order` are in `recommended`

Both are opinions. An inline shape cannot be imported, extended or documented, so the second use repeats it; `allowIn`
covers a literal that is a matcher rather than a shape. `interface-order` (types after imports, before runtime code) is
a house layout, and a shared config is one; hiding it outside `recommended` would only hide it from a direct consumer.
Its fix is a `reorder`, since where a comment goes is a judgement call. `base` restates it over `TYPED_FILES` to reach
`<script lang="ts">`.

### Size limits count code, and a suite has none

Limits: function 350, file 500, `utils/` file 800, blanks and comments free. A component file gets the same 500 as
any file: a React or Solid component meets the function cap; an SFC meets the file cap. `utils/` gets the most room because it is a drawer of
helpers, and the glob is `**/utils/**` because Angular spells the suffix in kebab. Suites, `__mocks__/` and `e2e/`
are exempt: a suite is as long as its case list. `.astro` is named only with `astro: true`, or a project without
the parser would lint it.

The workspace meets the same numbers (longest file 500, `utils/` module 756, function 293) and has no cap of its
own: a second number would be a standard the published one does not state.

### Magic numbers in source only

`@typescript-eslint/no-magic-numbers` (core rule off) for script and SFC files; suites, `__mocks__/`, e2e,
`*.config.*` and `constants.ts` exempt, since `constants.ts` is where a number gets its name. Allowed: `-1`, `0`,
`1`, `2`; `detectObjects: false`. Measured on the workspace with it on: these four allowed give 82 findings, an empty
`ignore` 664, `[0, 1]` 183.

### Expression complexity in source only

`sonarjs/expression-complexity` at `max: 3` for script and SFC files except suites, `__mocks__/` and e2e: a case may
spell out its condition; source names the parts. Config files and `constants.ts` stay in scope.

### `name-before-use` reports and never fixes

A fix would have to invent the name. `base` turns it on with `ignoreEmptyLiterals` and `ignoreLiteralArguments`,
suites included. A suite names parsed JSON `const parsed: unknown = JSON.parse(text)`; a typed helper or a
`JSON.parse` exemption would be a second way to say it.

### `base` carries no framework rule

`@stylistic` `recommended` and `sonarjs/recommended` ship JSX and framework rules to every file. `base` builds the
stylistic preset with `jsx: false` and turns the sonarjs framework rules off; each framework layer turns its own
back on. The layer suites hold `base`, `typescript()`, `vitest()` and `html()` to no framework rule.

### End-to-end and story globs

`playwright()` reads `**/*.e2e.*` and everything under an `e2e/` directory, not `*.spec.*`, so a unit suite never
gets its rules. `storybook()` keeps the plugin's own `*.stories.{ts,tsx,js,jsx,mjs,cjs}`: `*.stories.*` would hand
an `.mdx` story to the script parser. `e2e: 'maestro'` adds no layer, since Maestro flows are YAML.

### One Playwright suite for every shell

`shared/e2e/playwright/` holds the config and the home page spec once. They are written for `preview` on Vite's port
4173 with links in the header, and `playwrightWriter` sets what a shell's `playwright` share key says otherwise: Next's
`start`, a framework's own port, or the buttons of a starter with no router.

- **`node --run build && node --run preview`** needs no package manager's name, so the config is the same for all four.
- **The specs are `*.e2e.ts`**, which Vitest's default glob skips, so no shell's Vitest config names `e2e/`.
- **A taken port is an error, not reused**: another project's server answers there as readily.
- **`vite-crx` is not asked.** A spec needs a persistent context with the built extension loaded and its id, which only
  a background surface gives, and Firefox loads none.

### Destructuring in declarations only

`prefer-destructuring` covers declarations only: on an assignment the fix needs `({ width } = box);`. Arrays are
off, since `list[0]` names an index that `[first]` hides.

### Aliases come from the program's `paths`

`@linteljs/prefer-alias` reads aliases off the TypeScript program, since the tsconfig is already where a project
declares them; a list in ESLint options would drift. So it needs type information and sits in `typescript()`.

### No parameter properties

A parameter property emits code, so Node's type stripping and `erasableSyntaxOnly` refuse it; `typescript()`
holds that even where the flag is unset.

### Rules `base` leaves off, measured

- `@stylistic/curly-newline`: no finding in this repo (895 files), the rendered templates (3,512 files) or the fixer
  samples, by default or with `consistent: true`; `always` reports only `class X extends Error {}` here (4). All it
  adds is the braces of a `case` or bare block, which `brace-style` skips.
- The `export` entry of `padding-line-between-statements`: never settles in a barrel (46 findings left after
  `--fix`).
- `import-x/consistent-type-specifier-style`: neither style matches the workspace's `prefer-inline` merges
  (279 and 324 findings).
- `import-x/no-named-as-default`: 70 findings, all a value exported both ways on purpose.
- `import-x/default`, `named`, `namespace`: TypeScript reports each (TS1192, TS2305, TS2339).
- `import-x/no-deprecated`: `@typescript-eslint/no-deprecated` already reports it.
- `sonarjs/deprecation`: in a sample of 37 deprecated uses it adds none to `@typescript-eslint/no-deprecated`, which
  reports 3 re-exports it misses. Its 11 other reports repeat a use at its import (10) or its closing tag (1).

### An untyped file carries no program

`disableTypeChecked` sets `project: false`, which typescript-estree 8.77 takes for a project in a single run
(typescript-eslint#13441), so a file's second parse, the next fix pass, carries a program of that one file.
`UNTYPED_PARSER_OPTIONS` sets `project: null` instead. Measured over 200 `.js` files of ESLint's `lib/` with that
program: 25 sonarjs rules threw, `sonarjs/deprecation` not counted. Turning rules off by `requiresTypeChecking` is no
substitute: sonarjs sets it on regex rules that report without types too.

### Rules `typescript()` leaves off, measured

- `@typescript-eslint/no-use-before-define`: with `variables: true`, four of five findings are mutual recursion
  between `const` arrows that no order settles; with `variables: false`, nothing TS2448-2450 misses.
- `@typescript-eslint/no-restricted-types`: the reference list bans only `Object`, already reported by
  `no-wrapper-object-types`.

### Rules the React core leaves off, measured

- `@eslint-react/no-leaked-conditional-rendering`: duplicates `sonarjs/jsx-no-leaked-render`.
- `@eslint-react/no-unused-props`: throws on every `.tsx` when `typescript` is off.
- `@eslint-react/dom-no-unknown-property`: on in the reference only for Emotion's `css` prop.

## Targets

Eleven: React, Next.js, Vue, Nuxt, Svelte, Solid, Angular, Astro, React Native through Expo, a Manifest V3
browser extension, and a TypeScript package with no framework.

Astro and the extension host a UI framework rather than being one. Both take the same `hostedFramework` answer, each
with its own `hostedFramework/<value>/` folders rather than the framework's shell, because a shell is app-shaped and a
host needs only the narrow set that varies. Svelte's host entry is the bare `@sveltejs/vite-plugin-svelte`, since a
host owns its entry.

### The extension target has three axes, and none is a second target

A `browser` (`chrome`/`firefox`), a surface list and an optional hosted framework move one shell rather than
forking it.

**The browser decides the manifest shape and the ambient types, not the bundler.** `crx` builds both, so a
hand-rolled multi-entry Rollup input buys nothing and costs hashed names the manifest cannot reference.
`@types/firefox-webext-browser` declares `browser.*` and no `chrome`, so the background starter is per browser.

**The surfaces decide what the extension is.** `popup`, `background` and `devtools-panel` drive the manifest, the
starter files, the build inputs and the coverage excludes. Unanswered means popup and background, and both are
recorded; an empty list stays empty. A devtools-only extension is normal. A panel needs a Rollup input of its own, since
the manifest names only the devtools page.

The manifest is **folded from the shares rather than templated**, since two axes reach its one shape, and birth-only,
since a real manifest is the project's within a week.

**The hosted framework** decides what a component is, which Vite plugin runs ahead of `crx`, and which layer lints.

Extension entry HTML stays at the repo root: the browser resolves pages against the extension root.

### React Router framework mode is a router value; Nuxt is a target

`router: 'react-router-framework'` is the third value of React's `router` answer: the same library with its build,
route modules and typegen on, and React already asks the router question. Its `react-router.config.ts`
sets `appDirectory: 'src'` and `ssr: true`.

Nuxt changes as many fields (solution-style tsconfig, no Vite config, `nuxt prepare`, auto-imports), but Vue asks
no router or mode question, so a mode would be an invented answer whose two values share almost nothing. It is a
target, taking what it shares from the Vue layers.

Neither moves the source root: `srcDir` and `appDirectory` are both set, so every glob reads `src/`.

### Nuxt components lean on auto-imports

The Nuxt shell's own components write `<AppMark>`, `computed` and `useRoute` unimported, as a Nuxt project expects. The
layers it shares with Vue keep their imports, since Vue reads the same files. `nuxt.config.ts` registers `~/components`
with `pathPrefix: false`, so a component is named for its file (`AppButton`, not `UiAppButton`), and `extensions:
['.vue']`, so a StyleX `*.styles.ts` beside one is not registered as a component. Kept imported: `useI18n` (vue-i18n is
not a Nuxt module here), the views a page names, and every type. Suites keep their imports, and the header's suite
navigates Nuxt's own router, since Nuxt's `useRoute` reads the app's route, not one a test installs. No layer rule fires
on an auto-imported name: the typed program reads `.nuxt`'s declarations, and no layer enables `no-undef` or
`vue/no-undef-components`.

## The templates

### How a template is laid out

**One file per axis, never per combination.** React's Contact demo crosses form, data layer and Zod as one file per
axis, joined by seams: `useSubmitContact()` has one signature in every api spelling, and the router lives in `App`.
The `path-collision` check refuses two files for one destination under one answer set.

**TanStack Router routes by file.** Its CLI writes `src/routeTree.gen.ts`, so a link is checked against the project's
own paths. The header still reads the one `ROUTES` list, so a page is named in both.

**A shell names the layers it reads**, in its share's `layers`: `shared` is framework-free, and `bindings/`, `app/` and
`kit/` hold a framework. Framework-free logic is shared even when its module is not: language matching, contact
endpoints and validation each live once under `shared/`, and only the framework shell stays per target. A copy of
framework-free logic in two targets is a defect. A layer file is placed under the target's own naming and folders
(`fetchExtendedUtils.ts` is `fetch-extended-utils.ts` on Angular), so naming alone never justifies a copy. Contact
endpoints sit in `apis/`, the one layer that knows HTTP, since the standard bars a service from importing an api.

**A shell file's path is its destination path**, under the folders of the answers that gate it.

### Every starter file carries a suite

A generated project gates at 100% with `src/**` included, so a starter file without a suite fails the gate it is
born with. A suite sits in a `testing/<runner>/` folder beside its file's, so one answer gates both; a suite covers what
it renders, so there are fewer suites than files; a hook usable only in a component is covered through one; a
`*.stylex.ts` table has no runtime and is excluded. The contact button carries no in-flight label, since testing it is a
race.

### Every component sits in a directory named for it

One kebab-case directory per component under `components/ui/` and `components/features/`, holding the component,
its suite and its stylesheet. Vue and Nuxt prefix `App` (`AppButton`, `AppMark`) because
`vue/multi-word-component-names` is an error and a single word collides with an HTML element. Route files stay as
the router names them, since there the filename is the URL.

### The colocated stylesheet is global, never a `<style>` block

Angular, Svelte and Vue scope local styles, so a shared class would not reach a component with a `<style>` block. A
component's `X.styles.ts`, or the component itself, imports its `X.css`, and Angular's `styles.css` imports each one;
nothing goes in `<style>`.

### Per-target notes

- **Astro hydrates only the contact island**, which ships with a form library alone. No router answer and no app-wide
  provider. `isCurrentPath` exists because Astro serves `/about` and `/about/` as one page.
- **The extension popup is built node by node**, not from markup: a CSP gives no reason to trust markup, and
  querying back out of `innerHTML` is a guard the 100% gate cannot cover. The mark lives in `lib/mark/`.
- **React Native's shell is under coverage**, rendered through `expo-router/testing-library`.
- **React Native's tabs are a route group.** A `+not-found` beside the tabs made VoiceOver say "1 of 5" over four
  tabs, so the pages sit in `src/app/(tabs)/` and the root layout is a headerless `Stack` holding the group and
  the 404.
- **Svelte's route list is not shared**: `resolve()` needs each route's literal, so it imports `$app/paths`.
- **Every framework reads a TanStack form through one selector**, since plain reads render the first value
  forever. Svelte's binding is a plain `.ts` module rather than a rune file for one boolean.
- **A component's props type lives in a plain module**, since a `.ts` import from a `.svelte` or `.vue` file is
  `any` under lint's compiler.

The form, data and mocking answers are demonstrated on a contact page, which every target but the extension and the
library has; those two are not asked the three questions. Under a form library Astro's is the hosted framework's own
page inside a `ContactIsland` that brings its provider (an island is its own root); the page hands it the build-time
words as a prop and the island follows `<html lang>`, so no i18n library ships to it. Under Astro Actions the page is
rendered on demand through the Node adapter and ships no island. Astro's Solid host inlines `solid-js` in vitest and
runs @solidjs/vite-plugin with `refresh: false`, or coverage stops at 95% branches.

## The starter page

Ten targets render one design. The extension popup is 360px wide and React Native has no HTML, so a single column,
no grid, and nothing that does not map to `View`, `Text` and `Pressable`.

### The HTML is the contract

Every form library and store emits identical DOM, so one suite covers every implementation by asserting on role
and accessible name, never on class attributes. The exception is the nav: an element that navigates is an `<a>`,
one that swaps view state is a `<button>`, so the no-router build renders buttons rather than faking anchors.

### Layout, routes and components

A header with the name and the routes, and a centred hero. Routes: Home (mark, name, lede, a counter under a store
library, and on Nuxt and an Astro with no host under every store), Contact, About (the gate, the standard, `sync`), Version (the stack and the
recorded answers). The form is a page, not a hero control: two fields turn the hero into a dashboard.

The components (`Button`, `TextInput`, `Mark`, `AppHeader`, `StatusPage`) are derived from those pages, not chosen
as a kit. `TextInput` takes `multiline` rather than a second `TextArea`. A section label or a key-and-value row is a
class, not a component: no props, no behaviour. Every web target adds `LanguageSelect` and `CodeText`, whatever the
languages. Astro differs, since its islands ship only with a form library: `LanguageSelect` and `CodeText` are plain
`.astro` components, and Astro Actions has a `FormField` and a `SubmitButton` in place of `TextInput` and `Button`.

### The mark

A beam with three lines that drift out of alignment and snap back: slow decay reads as drift, fast correction as the
fix. Pure CSS and SVG on the web; React Native draws it with Views and Reanimated, which it installs anyway, rather than
pay for `react-native-svg`.

**The hero carries it, the header does not.** A header ships to the project's users, and a tool's mark there
advertises linteljs without the project choosing to. A placeholder mark is refused too: an empty slot is more
honest.

### A crash and a status have one page

A render error and an unrouted path, each caught by the framework's own mechanism, land on one `StatusPage` per
framework: the code, one line (once, in `src/config/statuses.ts`), "Try again" on a crash and "Go home" always.
"Go home" is a full load, so a crash leaves no state behind.

A status ships only where something can produce it: a 404 needs a router, a 403 a loader, a server, or a boundary
that can tell a refusal from a crash. On client boundaries that is `ForbiddenError` in `statusUtils.ts`, shown with
no retry. A server render's error arrives without its class, so Next and React Router framework mode recognise it
client-side only. The extension has no framework boundary and no crash page. Astro's `500.astro` answers only a page
rendered on demand, since a crash in a static one fails the build. Next's `forbidden()` is experimental and unused.

`ErrorBoundary` exists only where the framework has no boundary of its own (React, Vue, Solid), and `RouteError`
only under a router that hands its error to a route component (React Router, TanStack Router). The rest use the
native one: Next's `error.tsx`, Nuxt's `error.vue`, Svelte's `+error.svelte`, Astro's `500.astro`, Angular's
`ErrorHandler`.

### Version renders what was recorded, and says so

Emitted literals under an "as of" line. `package.json` holds ranges, not resolved versions, and a browser cannot
know its machine's Node or package manager, so a runtime read is either wrong or impossible.

The same record carries `CHECK` and `GATE`, read off the emitted scripts with the manager's run prefix, so a page
cannot name a command the project does not run.

## Project structure

The published `repo-structure.<target>.md` rules describe the layout, per framework included. The templates seed
it populated rather than empty, so the first component has a sibling to copy. The shape was validated against a
real linteljs project (32 primitives, 14 features) that filled in the standard rather than drifting from it.

`services/` holds domain logic and never HTTP; `apis/` holds endpoints and per-direction schemas. `partials/` is a
private slot inside a page or feature folder, never nested. `components/{ui,features}/` applies to the extension
too.

The subject rule this workspace holds holds there too: `utils/` is the one folder of loose files, each ending in
`Utils` (`*-utils` on Angular), and every other module is a subject directory whose entry takes the subject plus the
folder's kind (`store/counter/counterStore.ts`). `config/` stays flat, since it holds data. Angular is kebab-case
throughout, `ng generate`'s spelling. Solid's hooks are `create*` in `lib/primitives/`, since `use` is wrong there.

A routed unit is a page whether or not a router was chosen, so adding a router later changes one component and
writes a route table; no page moves.

### Per framework

The route unit, hooks slot and per-target layout live in each `repo-structure.<target>.md`. Next has no Pages
Router. Angular's `src/config/` replaces `src/environments/`. The extension has no `lib/store/`.

### File naming

Each shell's `naming` and `folderNaming` sit under `eslint` in its `share.json`. `check-file` matches them with
`micromatch@4`, so an edited glob needs a fresh probe.

- **A component file is anything but camelCase.** File-based routers own spellings no positive convention accepts
  (`page`, `_layout`, `+page@(app)`, `[slug]`, `(tabs)`); a negative rule admits them and still rejects a camelCase
  component.
- **Tests carry no filename key; declarations carry their own.** `check-file` applies every matching key, so a test
  beside an SFC could satisfy nothing.
- **A route directory is exempt from the script rule only**, since `+layout.server.ts` is the framework's name.
- **Angular is one kebab-case key, declarations and `utils/` aside.**
- **Router folder segments are granted only where a file-based router exists or is plausible**: every target but
  Vue, Angular, the extension and the library.

## Answers

Every answer changes what the CLI emits. Something that changes nothing the CLI writes is a `pnpm add`, not a
question. Answer flags go through `parseLinteljsConfig`, so a bad flag fails like a bad config.

**A library is a thing that is only a dependency.** `libraries` holds `zod`, `es-toolkit`, `ts-pattern`, `t3-env`.
Anything that changes what is emitted, or of which at most one can be installed, is its own single-select field
(`form`, `styling`, `data`, `mocking`, `router`, `store`); a single select hidden in a multi-select makes every
consumer re-impose the exclusion.

**A 1.x `lintel.config.json` is not migrated**, and no run reads, changes or deletes it: its project answers again with
`create --existing`, which names the old file as one to delete. `lintel.config.v1.schema.json` stays
published because old files name it in `$schema`.

### Form, bindings, and the React test

At most one form library, or the framework's own form. React Hook Form is offered only where the target renders with
React: React, Next, React Native and an Astro site hosting it. Bindings follow the rendering framework, not the target:
an Astro site hosting React gets the React binding.
t3-env is `@t3-oss/env-core` except on Next, whose package reads `process.env` the App Router way.

### The styling answer

`styling: 'tailwind' | 'stylex' | 'css'`, plain CSS by default; a target offers what it can run. Angular has no
StyleX: upstream documents no Angular path, and an answer this repo would invent and own is not supported. React
Native has no StyleX (`react-strict-dom` is not production ready) and gets Tailwind through NativeWind 5;
NativeWind 4 is refused for pinning Tailwind 3 against the latest-only non-goal.

**StyleX dev CSS under a server-rendered document.** The Vite plugin links its dev CSS only through
`transformIndexHtml`, so Nuxt, SvelteKit, Astro and React Router framework mode link it themselves in dev.

**The elements do not change with the answer, only how they are styled.** Plain CSS names semantic classes, and Tailwind
and StyleX each spell a component's `X.styles.ts`, so the starter shows the idiom that was chosen. Its cost, a styles
file per component per system, is written by the gate from one table each (`tailwind-styles`, `css-markup`); `@theme
inline` and `defineVars` both point at `tokens.css`.

**The token vocabulary is the coming UI kit's**, web and React Native both. Several web spellings do not cross to
React Native, which argues for the kit's token layer being TypeScript that emits both.

### The data answer

`data: 'tanstack-query' | 'rtk-query' | 'fetch'`, `fetch` meaning the api layer is called directly; two cache layers in
one project is a combination the answer's shape refuses.

- **`rtk-query` requires `store: redux-toolkit`**, by the value's own `requires`, which both the prompt and the parser
  read. One predicate, so they cannot disagree.
- **`tanstack-query` is offered with every store.**
- **Either works with any form.** The form binds inputs; the data layer owns submit state.

Without MSW the contact api resolves locally, so it works offline, in CI and on React Native. Under
`rtk-query` it is an endpoint injected into `baseApi` (a `queryFn` without MSW), since a plain function would throw
away RTK Query's cache and hooks. The store registers the api's reducer and middleware: RTK Query's design, not
hidden.

### The api edge

**`fetchExtendedUtils.ts` ships on every target but the library**: the one place that speaks HTTP. It returns parsed
JSON or throws `ApiError`, so there is no `response.ok` to forget. The body is typed `object` because the type floor
refuses `unknown` shapes and type arguments are all or nothing. Query strings use `qs` in `repeat` format, since
`URLSearchParams` stringifies arrays as `a,b`; Angular lists `qs` in `allowedCommonJsDependencies`.

**MSW (`mocking: 'msw'`) makes an api layer demonstrable.** The boundary moves rather than the call site, so the
code under test is the code that ships. A suite sets `onUnhandledFrame: 'error'`, since an unhandled request is a test
reaching the network. The worker starts in development only and is not awaited (nothing posts before a person
sends the form), except in Nuxt's plugin, which Nuxt awaits anyway. SvelteKit's `server.fs.allow` gains
`__mocks__`, or the worker's import is a 403. The extension is not asked: it fetches nothing under `/api`.

The project's own install script copies the worker (`msw init`, reading `msw.workerDirectory`), not msw's
postinstall: that one swallows its errors, reads the manifest where the install ran, and a warm pnpm store
replays its cached build without running it, leaving no `mockServiceWorker.js`.

React Native is offered no MSW: msw 3 dropped `msw/native`, its React Native path.

The starter copy says what MSW changes, so the page never claims what the network tab contradicts: at create a locale
key's `<key>Msw` twin takes its place under MSW, and every twin is dropped, so no project carries one.

**The accessor takes each framework's own word**: `useExtendedQuery` on React (values) and Vue (refs, since an
unwrapped ref is a snapshot), `createExtendedQuery` on Solid (accessors, since Solid tracks reads) and Svelte,
`injectExtendedQuery` on Angular (signals, in an injection context). Astro gets the provider and
no accessor, since its binding is the hosted framework's.

**RTK Query gets `base/baseApi.ts` and no accessor.** `createApi` generates a named hook per endpoint. Domain slices
use `injectEndpoints`, because two `createApi` calls are two caches with invisible tags.

### The store answer

A store is a `choice` in `questions.json`, and a shell offers the values its `store/` folder holds, the framework's own
state among them. The extension is not asked: an MV3
service worker dies between events, so state belongs in `chrome.storage`. Angular offers SignalStore only: it is
NgRx's signal-first API, and its Events plugin covers the Flux style, so classic `@ngrx/store` would be a second
vocabulary.

On Vue, TanStack Store is made per app and provided through `storeProvider`, since a Nuxt server makes one app per
request and a store in a module would be shared by every visitor. Vite installs it with the other providers, Nuxt
through `plugins/counter.ts`. Pinia comes to Nuxt as the `@pinia/nuxt` module, which also carries its state to the
client.

TanStack Query's client follows the same rule where one React or Solid component also renders on a server (Next, React
Router's framework mode, an Astro island): `DataProvider` makes a client per server render and keeps one in the browser.
It is not held in `useState`, since React throws that state away when the first render suspends.

On React, `makeStore` makes the Redux Toolkit, Zustand or TanStack store and `StoreProvider` keeps it in `useState`, as
Redux's Next.js guide does and `useCreateStore` of TanStack does inside, so Next and React Router's framework mode make
one per server render, RTK Query's cache with it, and the browser keeps one. The single-page routers and Expo take the
same files: a second copy with the store in a module would save them one provider.

On SvelteKit the root layout calls `storeProvider`, which sets the TanStack store in Svelte's context, so each rendered
app has its own. The layout therefore sits under each store and styling, one writer per path.

Astro's one store is Nano Stores. With no hosted framework the home page shows it: `Counter.astro`, whose client
script binds the markup to the atom. With one, the package is installed and no page uses it.

### The router answer

Only React is asked (`react-router`, `react-router-framework`, `tanstack-router`, or a single page). Next, SvelteKit,
Nuxt, Expo and Astro route by file; Vue and Angular install their router unconditionally; Solid's is a `pnpm add`.

### The languages answer

`--languages` takes any subset of `en`, `ar`, `ja`, `ko`, `zh-CN`, `zh-TW`, default none. English always ships, the
fallback, through the same library and `LanguageSelect`, so a language added later is a locale file and a line in
`src/i18n/config.ts`. Only a target with an `i18n` place is asked.

- **One library per framework, the most used and maintained**: i18next with react-i18next (React, React Native),
  next-intl, vue-i18n (Vue, Nuxt), Paraglide JS (SvelteKit), @solid-primitives/i18n. Angular, Astro and the
  extension popup take none and share one single-brace resolver.
- **Placeholders are single-brace ICU, `{name}`**, the form most of them read; i18next is configured to match.
- **A detected language is never stored.** Order: stored choice, browser, English. The language select is the one
  writer, so a first visit does not pass for a choice.
- **Every target detects through one `lookupTags`**: script tags read as regions (`zh-Hant`, `zh-HK`, `zh-MO` as
  `zh-TW`). i18next's detector matched `zh-Hant` to `zh-CN`.
- **`src/i18n/config.ts` is written from the answers; everything else is a template.**
- **Shared tables hold keys, not text**, so every framework translates the same table; text around a command is
  one key through `Trans`, so the command keeps its `<code>` in any word order.
- **The contact rules return keys, not text.** `CONTACT_TEXT` names the keys they may return.
- **What stays English**: the gate's `runs` and the recorded answers' values, facts the generator writes.
- **Direction follows the language.** `<html lang dir>` on init and every change; the CSS uses logical properties
  only.
- **A server-rendered target serves the chosen language on the first byte**: React Router framework mode, Next,
  Nuxt and SvelteKit read the cookie, then `Accept-Language`, and hydrate in it.
- **Next translates without routing.** The language is the reader's choice, not a route: no next-intl plugin and
  no locale segment.
- **vue-i18n reads the shared locales as they are.** `@` is quoted at load, and `<code>` is split by `CodeText`
  rather than met with `v-html`.
- **Nuxt takes vue-i18n directly, not `@nuxtjs/i18n`**, which stores a detected language: under `no_prefix` with
  its cookie on, an `Accept-Language: ar` first visit (10.6.0) answered `set-cookie: language=ar` and served
  `<html lang="en">`. With the cookie off it reads no stored choice either.
- **SvelteKit takes Paraglide JS, not svelte-i18n**, which pinned an esbuild with an advisory; Paraglide audits
  clean and runs no build scripts. Its inlang plugin loads from `node_modules`, not the CDN, so a compile needs no
  network. Inlang reads it by path, not Node resolution, so a monorepo declares it at the root, the one
  `node_modules` every manager installs a root dependency into, and points two levels up.
- **Paraglide is a compile step**, run before `svelte-kit sync` in `prepare` and `typecheck`. Detection stays ours:
  `getLocale` reads a store and the strategy is `baseLocale`.
- **Solid takes @solid-primitives/i18n**: no dependencies, no install scripts. It is imported as
  `createTranslator` so `solid/reactivity` reads the accessor as tracked, which it is.
- **Angular takes no library, not `@angular/localize`**, which builds one bundle per locale, so a switch is a page
  load and the locales would become XLIFF. A module-level `signal` is the whole runtime.
- **Astro takes no library, not Astro's i18n routing**, which makes a language a URL. Pages render English at build
  and mark elements with `data-i18n`; the contact island takes its words from the page instead.
- **An inline boot sets `lang` and `dir` before the first paint**, since an Astro page is a full load and a bundled
  module runs too late for Arabic. The suite checks `bootScript()` is `bootLanguage`'s source plus the config,
  rather than evaluating it, which `sonarjs/code-eval` forbids.
- **React Native keeps the choice in AsyncStorage 2.2.0**, the version Expo's SDK pins (381 KB); 3.x is 52 MB and
  expo-sqlite 78 MB.
- **The device language comes from expo-localization, not `Intl`**: iOS resolves `Intl` against the app's own
  localizations, so Arabic reads as `en-SA` in Expo Go. `expoConfigWriter` adds its plugin to
  `app.config.ts`, and for a project with languages `supportedLocales` names them to each system, Chinese by script
  on iOS.
- **A project is born with app identifiers**, `com.anonymous.<name>`, Expo's own default: a native build needs them, and
  Expo can write them into `app.json` alone. One serves both systems, so it keeps to letters and digits.
- **The first render is English**, matching the static web export; the stored language switches in an effect.
- **The picker is a button opening a `Modal`**: React Native has no select.
- **Native direction follows the chosen language in a build, and the device in Expo Go.** Native lays out
  direction at launch, so in a dev build or a release a switch or a cold launch whose language runs the other way
  calls `allowRTL` and `forceRTL`, then `reloadAppAsync` from `expo`; a stored key allows one reload per direction.
  A device already in Arabic needs none of it: both systems read its language at launch.
  The expo-localization plugin always takes `supportsRTL`: true with a right-to-left language, else false. Left out,
  it is true, and Android lays an app with no Arabic out from the right on a phone set to Arabic, until the start-up
  code reloads it. False is written into `Info.plist`, `strings.xml` and the manifest's `android:supportsRtl`, and
  both systems apply it before the first render. A build writes nothing for true, so what the app forced survives a
  cold launch; `null`, which older SDKs needed for that, now reads as false and turns right to left off. The plugin
  copies the value into `extra`, without which Android's Expo Go reads false.
  Expo Go resets a forced direction each time it opens a project (Expo's localization guide), so there the app
  forces nothing and both systems lay out by the device's language. A non-goal: mirroring every style by hand to
  fake a direction Expo Go will not set.
- **The starter's sentences take the chosen language's direction, through `writingDirection` in the text sheet.** iOS and
  the web lay a paragraph out by its first strong letter, so Arabic that opens on "Expo" ran left to right. `key` and
  `value` keep their own, since `.husky/` or a command set right to left would move its punctuation. Android 0.88 drops
  the property (`TA_KEY_BEST_WRITING_DIRECTION`) and builds every text layout first-strong, so no style reaches it.
- **The extension popup takes no library, not `chrome.i18n`**, which follows the browser's language and cannot
  switch at runtime. Only an extension with a popup is asked; the popup is translated, since it is the whole
  interface.
- **The DevTools tab title is read once.** `devtools.panels.create` takes it at creation and neither Chrome nor
  Firefox offers a setter, so a language chosen in the popup titles the tab from the next DevTools open; the
  panel's own page follows on its next load.

### Recorded answers

`linteljs.config.json` holds answers alone. 1.x's `aliases`, `ignores` and `resolveConditions` are not recorded: an alias
belongs to the project's `tsconfig.json`, which ESLint reads its aliases from, and the other two to the `linteljs()`
options in its `eslint.config.ts`. `browsers` (how many manifests, asked as "Package for") is separate from `browser` (the
background shape and types): one bundle, the manifest swapped at package time. `packageManager`,
`packageManagerVersion` and `nodeVersion` are read off the host that ran `create`, see
[The executor's manager and Node](#the-executors-manager-and-node).

## Versions

### The published packages' floors

Both libraries need Node `^22.13.0 || >=24`, the floor ESLint 10 sets, and peer ESLint `>=10`, flat config only:
the plugin ships no eslintrc presets. CI's `oldest-runtime` holds those floors with Node 22.13 and ESLint 10.0.0.

### Solid runs on 2

The Solid target and a Solid island in Astro or the extension install `solid-js` and `@solidjs/web` 2, with
`@solidjs/vite-plugin` and `@astrojs/solid-js` 8. Two prereleases are taken because no stable release peers Solid 2:
`@tanstack/solid-query` 6.0.0-rc.7 and `@solidjs/testing-library` 1.0.0-rc.2, each pinned exactly. An alpha is
not taken. `eslint-plugin-solid` ships `configs/v2`, so the layer will switch on the version rather than fork.

Three answers are not offered where Solid is the UI, on the Solid target or in Astro hosting Solid, because their
Solid package has no stable Solid 2 release. Each carries an `excludes` in `templates/common/questions.json`, and its
Solid templates stay in place for the release that lifts it:

- `tanstack-form`: `@tanstack/solid-form` (TanStack/form#2464 open).
- `tanstack-store`: `@tanstack/solid-store`, which reaches Solid 2 only at 1.0.0-alpha.0.
- `nanostores`: `@nanostores/solid`, which peers `solid-js` ^1. Astro has no other store, so with Solid it asks none.

### The React Compiler runs natively

React and the React hosts run the compiler as `oxc-transform-react` through `@vitejs/plugin-react`'s `compiler`
option, not Babel: `@astrojs/react` 7 refuses the `babel` option, and Babel needed three more packages. The
built bundles carry the memo cache calls, so it is proven to run. The Babel pass, `reactCompilerPreset()`, is the
fallback. `oxc-transform-react` takes a tilde on its 0.156 line, the newest that `@astrojs/react` peers (`<0.157.0`);
`@vitejs/plugin-react` 6.4 takes up to 0.164.

The compiler is off under `VITEST`, since the memo cache leaves an unreachable branch per component. Next keeps
its own switch, off; framework mode runs none; React Native keeps `babel-preset-expo`.

## React Native

### Jest and jest-expo, not Vitest

React Native's suites run on Jest through `jest-expo`'s default preset, the runner Expo ships and tests against, rather
than a 0.1.x single-maintainer Vitest plugin. The trade is stability, and the 100% gate still holds. The shell's
`testing/` folder offers the one runner and `testing` records it, `jest` here, so the config names what runs. `vitest`
on React Native is refused like `jest` elsewhere, since nothing offers it there. `Platform.OS` is a runtime read, so
`jest.replaceProperty` covers a web branch.

The accepted costs:

- Suites compile to CommonJS, so no top-level `await`: setup takes modules through `jest.requireActual`.
- Jest stays on `^30`, the major jest-expo 58 depends on; another one puts two majors in the tree.
- Slower than Vitest; `testTimeout: 15_000`, since a first render transforms React Native lazily.
- `jest.config.js` extends the preset's `transformIgnorePatterns`: it un-ignores `.pnpm` and not `.bun`, where Bun
  keeps a workspace's packages.
- The project lists `@babel/runtime`, which babel-preset-expo writes into every module: Bun's isolated workspace puts
  only listed packages in a project's reach. It stays on `^7`, the major the preset depends on.

No worklets Jest resolver: under pnpm it strips native extensions from expo-modules-core's path, and a web file
throws. Reanimated keeps the View stand-in mock.

The `react-native` export condition needs `jest.config.js` to un-ignore redux-toolkit's `immer` and `react-redux`.
No `babel.config.js`: the default preset carries its own transform.

`sync` changes no runner. A project whose installed runner differs from the target's is refused before any write,
naming both; rewriting its lint and tsconfig for Jest would strand suites `sync` does not own.

### `build` is `expo export`, and it takes a layout rule

`check` ends on `build` everywhere. `eas build` needs an account and a remote builder, so this `build` is
`expo export` for ios, android and web, which needs no Xcode or Android SDK.

**No test file under `src/app/`, ever.** expo-router collects every `.ts`/`.tsx` there as a route, and its `ignore`
option cannot be written in the app config; a suite there breaks the web and ios exports. Route suites sit in `src/`,
named for the route flattened (`app-tabs-index.test.tsx`). Change `build` or this layout only with a green `e2e`
run behind it.

### It follows the Expo SDK's pins, not react-native's latest

react-native, react, Reanimated, worklets and the Expo modules sit at exactly what the SDK's default template pins,
which `expo-doctor` checks; no Expo SDK is tested against a newer react-native. react, react-dom and their types are
pinned under `versions` in the expo shell's `share.json`, not `VERSIONS`, since other targets are newer. In a monorepo
every React project takes them, or npm installs two Reacts and the root's `check` fails, and each writes them out in
place of `catalog:`, so one project moving them moves no other. `create --add` of a React project takes what the Expo
project has on disk, which a later SDK may have moved; `create --add` of an Expo project names the projects on another
React and edits none, since a dependency there is the user's. A template release is taken only once every floor it names
passes pnpm's `minimumReleaseAge`.

The project declares `@react-native/metro-config` at react-native's version, or the CLI plugin's exact peer and
worklets' `*` peer resolve apart. Yarn's YN0086 reports inside Expo's own tree each get a `packageExtensions`
entry, never `logFilters`.

### A native build runs on Xcode 27 and any JDK from 17

Xcode 27's SDK refuses to launch an app without the UIScene life cycle
([expo/expo#46664](https://github.com/expo/expo/issues/46664)). Expo SDK 58's project template adopts it, so
`app.config.ts` carries no opt-in: `expo-build-properties`' `ios.enableSceneSupport` is a no-op there that only warns.

Android on JDK 24+ fails in `configureCMakeDebug` (Prefab's bundled JNA warning is taken as a failure), and no
committed flag reaches that process. React Native builds on JDK 17, so a starter config plugin writes
`android/gradle/gradle-daemon-jvm.properties` on every prebuild, and Gradle runs on JDK 17 whatever `JAVA_HOME`
says, downloading it if absent. The generated README names `expo run:*` through the project's manager, since `npx`
fails `devEngines` with EBADDEVENGINES.

### The document head is web only, and a dev build carries no dev client

On iOS `expo-router/head` throws in development unless the plugin names a real `origin`, which a starter has none
of, so `DocumentHead` renders `<Head>` on the web only. `expo run:ios` opens a dev-client URL that expo-router maps
to `/`, so neither `expo-dev-client` nor `+native-intent.tsx` is added for a 404 that does not occur.

## Package managers

One list, the share's `allowBuilds`, feeds each manager's install-script allowlist: pnpm `allowBuilds`, bun
`trustedDependencies` (which replaces bun's own default list), npm `allowScripts` (npm 12 blocks what it does not
name). Yarn needs none: `.yarnrc.yml` sets `enableScripts`.

A share's `overrides` pin a dependency under one parent, never everywhere: npm and bun nest `overrides` by parent,
yarn's `resolutions` take `parent/name`, pnpm's `overrides` take `parent>name`. Each manager reads them at the
install root only, so a monorepo's root carries its project's. Bun reads the nested form from 1.4.0, which is
its floor: an older bun warns and installs unpinned, measured on 1.2.0 to 1.3.14.

Every manager with a release-age gate gets two days, linteljs exempt: pnpm `minimumReleaseAge`, bun
`install.minimumReleaseAge`, Yarn `npmMinimalAgeGate` (only when the recorded Yarn is 4.10.1+, which reads it). A
half-published dependency once failed every bun and yarn case that pnpm's gate held back. The e2e harness zeroes
none of them.

pnpm also holds an existing lockfile to the rule, and refuses the install over one release under two days old
(measured on 11.5.0 and 12.30.1; 10.34.10 and 11.0.0 take it). `create --existing`, `create --add`, and
`create <name>` over a directory with files, add the rule all the same, and where there is a `pnpm-lock.yaml` they say
how to get past that:
`pnpm purge --lockfile`, or a wait. `pnpm clean` is the same command, but a project's own `clean` script runs in its
place. Yarn and Bun install what their lockfile holds, so the run says nothing there: measured on Yarn 4.19.0 and
Bun 1.4.5.

npm emits no `.npmrc`: a peer conflict must fail the install rather than be chosen silently by
`legacy-peer-deps`. Peers npm resolves correctly unaided are not named for it; `test-renderer` is, since npm
otherwise picks one that clashes with Expo's React. Yarn needs `nodeLinker: node-modules`, since PnP breaks the
ESLint TypeScript resolver.

`.yarnrc.yml` is emitted, so its `packageExtensions` follow what a project installs (in a monorepo, what every project installs: the root file is the only one yarn reads), and it answers a peer with
`packageExtensions`, never `logFilters`. A peer supplied by a tree the project does not own is marked optional on
the asker. `postcss-html` on `postcss` is answered by supplying it: stylelint 17 dropped its own, and marking it
optional leaves YN0002 printing. A blanket `YN0002`/`YN0060` discard would also blind the suite's no-warnings
assertion on yarn. No target filters anything.

Vitest's hard peer on `vite` is answered by the project listing it: each `testing/vitest` share whose shell does not
build with vite names it beside `vitest`, at the catalog range the other managers would resolve the peer to.

A share writes a target's install step as `prepare` whatever the manager; the package.json writer names it
`postinstall` on yarn, which runs only `preinstall`, `install` and `postinstall`, for each workspace member as well as
the root.

### The executor's manager and Node

The package manager is not asked and not flagged: it is the one that invoked the CLI, recorded, and refused below
`MANAGER_FLOORS` rather than installed. A project declares it three ways: `packageManager` at the exact version
that ran `create` (corepack and pnpm's switch read it), `engines` at the tested floor so a project is not pinned
to one patch, and `devEngines.packageManager` with `onFail: 'error'`, the one that refuses another manager. Bun
gets no `packageManager`, since corepack and pnpm do not know it; `engines.bun` says it instead. pnpm's floor is
10.26.0, where `allowBuilds` exists.

Node is `>=22.18.0` for a generated project (`NODE_FLOOR`): type stripping is on by default from there, and the
shipped scripts and hooks run as plain `node file.ts`. This CLI takes `^22.22.2 || ^24.15.0 || >=26`
(`CREATE_NODE_RANGE`), which `@inquirer/prompts` sets, so a machine that runs `create` runs the project it writes. CI runs the major recorded in `nodeVersion`.

The CI workflow is a plain file in each `templates/project/packageManager/<manager>/`, whose one slot is that major. Its
third-party actions are pinned to a commit, since a tag can move; GitHub's own go by major tag. The Yarn one runs
`setup-node` twice: Node 25 and later bundle no corepack and a runner's own yarn is 1.x, so corepack is installed onto
the project's Node first, and `cache: yarn` asks the yarn it brings for the cache folder.

### Yarn 1 is not supported

`yarn` means Berry, floor 4.0.0. Yarn 1 reads no `.yarnrc.yml`, has no `packageExtensions`, no `dlx` and no
install-script gate, so supporting it meant a row in every manager table. The floor refuses it by name.

## Monorepo layout

`--layout monorepo` writes N projects, 1 to 20, each an App (a framework target) or a Package (the `typescript`
target), root tooling aside. A project's kind and directory derive from its `target`, never recorded, so no state
can disagree: an App lives in `apps/<name>/`, a Package in `packages/<name>/`. A project is built at bare paths, then
moved under its directory, so nothing that writes a file knows the layout. A single layout is the same shape,
`projects` of one.

- **Workspace keys and project keys.** `layout`, the manager and its version, the Node version, `typeSafety`,
  `agents` and `plugins` are asked once and sit at the top of `linteljs.config.json`; every other answer belongs
  to a project under `projects`. `plugins` is offered with any agent.
- **Names.** The workspace name follows the npm-name rule and names the root `<name>-workspace`. A project name is
  kebab-case, unique, and not the root's, since it is both the directory and the package name.
- **A terminal asks one project after another**: the layout, how many projects, then each one's name, framework and
  questions, then the workspace questions. A count of 1 asks no name and takes the workspace's.
- **`--project <name>` groups the answer flags after it**, repeatable, so N projects are one non-interactive run.
  A run with `--project` asks nothing, `--yes` or not.
  Without `--project`, the flags mean what they mean in a single repo.
- **Plain workspaces.** The manager's own workspaces and recursive run. Turborepo, Nx and Bazel are deferred: a
  task graph and cache a few packages do not need, and one more config across four managers.
- **ESLint per package.** Each package lints, typechecks and tests itself; one root config would have to know every
  package's layers. The root keeps one lint-staged config, so lint-staged runs each package's from its directory.
- **The root lints like a single repo**, over its own `scripts/`.
- **An app copies msw's worker itself**, from its own install script ([The api edge](#the-api-edge)).
- **`sync` syncs every project**, each in its own directory, and the agent files for all of them at once.
- **`--add <name>` plans every recorded project and the new one**, so no rule file of another project is taken for
  stale, then compares only what the new project brings: its own directory, the root files that hold every project's
  entries (`UNIONS` in `reconcile/constants.ts`) and the agent files. The root `package.json` only gains what it lacks
  (`ADDITION_POLICY`): `create`'s merge would reset an edited script and drop a `prettier` added on purpose. The catalog
  too, since the other projects run on it, so an exact or tilde version it contradicts is in the new project's own
  `package.json` (`reconcile/run/addition/utils/`). A pin on TypeScript moves all the same, since the new project would
  run on it. The fix step runs on the new project alone. It reads the recorded answers as written, since the parsed
  config drops each `none`, and takes the workspace's name from the root `package.json`, since a clone can sit in any
  directory.
- **Single only for `--existing`**, which never moves files and cannot infer N frameworks without guessing;
  `--layout monorepo` is refused there.

## What a project owns

Every run builds the whole Tree, every file of every project, from the answers; `reconcile/` compares it with what is
on disk, and `apply/` writes the difference.

### One Tree, and why `sync` compares only part of it

- `create` compares every path, each under its `POLICY` (`reconcile/constants.ts`): `owned` is rewritten, `birth-only`
  is written once, `merged` keeps the project's entries, and a path with no kind or no entry asks before it is replaced:
  its directory may hold files already, so `scripts/`, `.husky/` and `src/config/linteljs.ts` may be the project's own.
- `create --existing` compares what `STANDARD` lists and the agent files, under the same `POLICY`, and what `REFRESHED`
  lists only where the project has it: nothing but the starter's page reads `src/config/linteljs.ts`. The rest is a
  starter's, and a starter planted in a project that has its own source would only be deleted. Recorded answers win over
  answer flags, which the run names as not used.
- The `package.json` that `--existing` merges is first cut to what the project needs (`reconcile/run/needs/`). A package
  goes in where a file this run writes names it, a script runs it or a lint layer loads it, read from those files, so a
  new target needs no list; `BESIDE` holds only the peers no file names. The package of an answer the user gave
  (`NAMED_ANSWERS`) goes in too, read from that answer's folders; a default confirmed in the prompt counts as given. A
  starter's spec does not, so the run asks for one under `e2e/`. The suite pins what every shell leaves out. A
  script the project has stays unless the gate runs it by name: a `build` replaced by ours would publish another folder.
- `--existing` never moves a package across a major, or down, unasked (`stepOf` in `reconcile/run/utils/`): the user has
  code on that version. The standard is built both ways, and where the two `package.json` part is what one question
  lists. Under `--yes` the run takes ours only where a need in `PEER_NEEDS`, `GATE_NEEDS` or `HOOK_NEEDS` is missed,
  since a project that npm refuses, whose lint cannot load or whose commit hooks never run is no use to anyone, and
  again for each need that move brings, until none is left (`requiredRunOf`): Vite 8 brings a newer
  `@vitejs/plugin-react`. The rest of the user's stay. A move that ends at one of `FRAMEWORKS`, as TypeScript 6 does at
  Angular 22, stops the run before any write: create changes the version and runs no migration, so nobody there would
  see the app break. TypeScript is not the user's to keep: no project leaves `create` below `TYPESCRIPT_FLOOR`, so a no
  in the terminal takes it as well, with only what it brings, and stops where that ends at a framework. A range that
  names no version (`isUnjudgedTypescript`) takes ours, since nothing says it is on 6, and so does one that lets 7 in
  (`isOpenTypescript`), as `>=6` does: npm would install the newest, which typescript-eslint refuses. It refuses 6.1
  too, but none is published, so `^6.0.0` is accepted. Which defaults a project on such a range built with is read from
  `node_modules`, the workspace's too, and with nothing there the run names the configs it cannot judge
  (`unjudgedNoticeUtils.ts`). A pin decides what installs whatever the manifest lists, so one the setup refuses takes
  ours as well (`typescriptPinsRun`, under every `create` and `sync`): npm refuses an override that differs from a
  direct dependency, so it is our range to the letter. One scoped to another package, one on versions below 6 alone and
  `$typescript` stay. The other tools of `GATE_NEEDS` stay on a no. All three (`terminal/constants.ts`) list what a run
  can break by keeping one: Husky 8 takes the bare `husky` of our `prepare`, prints its usage and exits 0, so a kept one
  keeps its own `husky install` beside ours. A lint plugin has one row, for ESLint 10 or for the peer range of
  `@linteljs/eslint-config`, whichever asks for more. A package released in step with one the project keeps goes in at
  that one's release (`RELEASED_WITH`): `@vitest/coverage-v8` by Vitest, `jest-expo` by the Expo SDK, Angular's compiler
  and build by `@angular/core`, `@react-router/*` by `react-router`.
- A lint config or plugin in `LINT_ONLY` (`reconcile/merge/package-json/constants.ts`) goes by name and not by version,
  from `dependencies` as well, where some projects list it. Each config has a release whose peer range stops before
  ESLint 10, and no plugin there has a current one that takes it. `eslint-config-next` 16 takes any ESLint from 9, but
  it brings plugins that stop at 9, and the Next layer runs the same `@next/next` rules through the plugin itself. The
  project's own config, the one reader, has moved aside. The other superseded packages go from `devDependencies` alone,
  since an app may run on `jsdom`.
- The packages of `LINT_SCOPES` are libraries as well as plugins, so one stays where a tracked file other than a lint
  config imports or requires it (`importedUtils.ts`), and so does one `angular.json` names, a `ng lint` builder. A name
  built at run time cannot be read. The plugins and configs go wherever they are imported, since only a part of the old
  lint config does so. `create <name>` over a directory with files does not look and drops them all. It lists every
  value of the user's the merge replaces in a `package.json` or `pnpm-workspace.yaml`, old and new, by
  `manifestNoticeUtils.ts`, which `--existing` shares. The merges of `.yarnrc.yml` and `bunfig.toml` replace none. Both
  compare before `typescriptPinsRun`, which names each pin it moves with the reason.
- A lint plugin the setup does not list has no version of ours to move to, and may be one the user still wants, so it
  stays, and the run names it where `PEER_NEEDS` or `LEFT_NEEDS` says npm refuses it.
- The gates look where a project under `--existing` keeps its source (`reconcile/run/source/`): the root folders and files
  that hold tracked source, less configs, tests, tools and assets. `lint:types`, `lint:css` and the coverage list all take
  that one answer, since each passed over a missing `src/` in silence. With `src/` alone they stay as a created
  project's, byte for byte, and the run names a gate that would find nothing.
- The project's `tsconfig.json` stays under `--existing` (`reconcile/run/tsconfig/`), since a build config that extends it
  took our `noEmit` and wrote nothing. Only the options in `STRICTNESS`, which check and never change an output, go over
  it, or over the configs it references where it lists no file itself, which `typecheck` then reads with `tsc -b`; the
  suite holds every other option a shell sets as the project's. Its `include` often leaves out `eslint.config.ts` and
  `scripts/`, which a build must not emit and typed lint cannot read outside every config, so
  `tsconfig.linteljs.json` holds them and the root references it. That one is `composite` beside a root with files, as
  TypeScript asks of a reference, and never shares a file with another config, which TypeScript 6 refuses (TS6305). An
  alias of ours goes in only for a folder the project has, where nothing is emitted and no build or test config of its own
  would fail to follow it, since the linter rewrites imports to it.
- A run that moves TypeScript past 5 (`compiledReader.ts`) writes the defaults 6 changed into each config that relied on
  one (`defaultUtils.ts`), since the project's build settings stay. Measured on the option tables and computed options of
  5.9.3 and 6.0.3: `types` went from every `@types` package to none, `noUncheckedSideEffectImports` and `strict` from
  off to on, `rootDir` from the folder that holds the source to the config's (TS5011), `target` from ES5 to ES2025,
  `module` from CommonJS to ES where no target is set, `libReplacement` from on to off. Each goes in only where the
  project shows it, read from its files, since `--existing` may run before an install. `types` is `["*"]`, which
  TypeScript names to restore 5. A stylesheet import gets the old `noUncheckedSideEffectImports` and not `vite/client`:
  that one brings the types of assets and `import.meta.env` along, which may clash with the project's own, and it serves
  no other bundler. A `rootDir` moves the `.tsbuildinfo` out of `outDir`, where a build after a cleaned `outDir` would
  find it and write nothing, so a build that keeps one names its place.
- `moduleResolution: node10` and `esModuleInterop: false` were defaults as well, and 6 deprecates both. A resolution left
  out becomes `bundler`, which reads a package's `exports`. A call of a whole package (`import * as x`) is what breaks
  without the second: 6.0.3 refuses it (TS2349), and its CommonJS output throws. With the option off again it compiles
  and emits the bytes 5.9.3 did, under `commonjs` and `esnext`, so a project that holds one gets it, and the run names
  the files. 5 had it on under Node.js's modules and `preserve`, so a config with one of those is left. The config lint
  reads tests by inherits the option (`coveringOf`), since a test imports those files. Options the project sets and 6 deprecates stay, with
  `ignoreDeprecations: "6.0"` in the config that sets them, or in one that inherits them from a config this run does not
  write (`deprecatedUtils.ts`). What replaces a resolution depends on what runs the code, so that is the user's to change
  before TypeScript 7, and the run names each (`refusedUtils.ts`). Measured on 6.0.3, the setting silences every option
  in `DEPRECATED_OPTIONS`, and `esModuleInterop: false` still means what it did. It silences nothing in
  `REMOVED_OPTIONS`, which 5.5 dropped, and "5.0" silences none of the first list, so an older one is raised.
- TypeScript the project's configs leave out, such as `tests/`, goes into `tsconfig.linteljs.json` as well
  (`outsideUtils.ts`), since the linter fails on a file in no config. That config then extends the project's main one,
  for its `jsx`, `paths`, `lib` and `types`, and takes in the declarations beside the source, such as a
  `vite-env.d.ts`, since no import leads to them and a declaration may sit in two configs. Under a root with files, one its source imports must stay out (TS6305), so
  the project's own `tsc --listFilesOnly` says what is read, or `vue-tsc`, which follows a component. Our reading of
  `include` cannot see an import, and without the project's packages nothing is covered and the run says so. Under a
  root that only references others, the linter looks at what each `include` names and not at imports, so that reading is
  the answer. A folder with a `tsconfig.json` answers for itself.
- A root with files that a script builds with `tsc -b` gets a `tsconfig.build.json` (`splitUtils.ts`), and the scripts
  name it. TypeScript would build the reference to our config too, and a composite one refuses the source `tests/`
  imports (TS6307), while holding that source as well fails the root (TS6305). The new config extends the root, so it
  has its files and options, and repeats the project's `references`, which are not inherited. It names the root's
  `.tsbuildinfo`, which TypeScript would call after the config, so the build writes the same files as before and no
  ignore line has to follow. The root's `include` stays, so a plain `tsc`, tsup, tsdown, Next or a declaration plugin
  that reads the root sees no test. Where a script names the root or another config, cannot be read, or the project has
  a `tsconfig.build.json` that a bare build does not name, nothing is split, and the run names the files lint cannot
  cover.
- Where the root only references others, a bare `tsc -b` in a script would now build `tsconfig.linteljs.json` too, and a
  type error in a test would stop a build that passed. `tsconfig.json` serves lint and the editor, and a build names its
  own configs, so the run writes what the root referenced before into the command (`buildScriptUtils.ts`). That goes for
  every script but the gate's own, a watcher and create-vue's `type-check` among them: the first watches what it did, and
  that project's `build` runs the second. `typecheck` stays bare and checks every config. `--clean` stays too. A call
  that names the root, sits in quotes, follows a `cd` or has a runner we do not know stays as it is, and the run says
  what it now checks.
- A build that runs the project's `typecheck` takes that script's own text in the place of the call
  (`gateCallUtils.ts`), since ours takes the name and checks the tests too. The same for `check`, in the build scripts
  alone: ours ends with the build, so a build that runs it never ends. A call to `lint` stays,
  since replacing the project's lint is what the run is for. A call among several (`run-p`), in quotes, after a `cd`, or to a script with a `pre` or `post` hook stays, and
  the run says what it now does. A project a run has been through is left alone, since those scripts are ours there.
- `sync` builds the same Tree from the recorded answers, for every project, so no other project's rule reads as stale,
  and compares the plugin and the agent files (`reconcile/run/agent-files/`), then the `@linteljs/*` ranges and the
  lint peers, in each manifest and the root catalog, and the ESLint configs. No script, other dependency,
  workflow or build config is compared, since each is the project's after its birth, and a `tsconfig` is read only
  where TypeScript moves to 6.
- `sync --add <name>` is a birth: `create --add <name>` under another name ([Monorepo layout](#monorepo-layout)).

`sync` reads `linteljs.config.json` and, but for `--add`, never writes it, so a reformatted config keeps its bytes.
A 1.x project has no recorded answers, so `sync` stops, and says to answer again with `create --existing` and then
delete `lintel.config.json`.

### What `sync` writes, and what it asks first

Everything that names `sync` names it under the project's own manager (`pnpm dlx`, `npx`, `yarn dlx`, `bunx`): the
project has no bin, and `npx` fails `devEngines` with `EBADDEVENGINES` under another manager.

The runner-switch refusal runs first. Then:

- **`plugins/linteljs/` is written without asking**: the one tree no project edits.
- **The agent files are written without asking**: the rules in the plugin's `references/`, and the
  `linteljs-*` files in `.cursor/rules/`, `.github/instructions/` and `.agents/rules/`. The settings files of the
  chosen agents take our entries by their merge, and keep the project's.
  One no project needs now is deleted without asking, and the run names it. Only those names are: `linteljs-*` directly
  in the three folders, and anything in `references/`. A birth-only file of a dropped agent stays, a bare `CLAUDE.md` aside; a merged
  one loses our entries (What `sync` may delete).
- **`AGENTS.md` is a marked block**: sync rewrites what stands between `<!-- linteljs:begin -->` and
  `<!-- linteljs:end -->`, and appends the block to a file with neither marker. One marker alone, the two reversed or
  a repeat is refused, since where the user's text starts would be a guess.
- **`CLAUDE.md` is written once**, as `@AGENTS.md`, and is the user's from then on. It is deleted only while it says
  nothing else, by the run that deletes the `AGENTS.md` beside it.
- **The `@linteljs/*` versions missing or behind** are shown, then a y/N. A non-version range like `workspace:*` or
  `catalog:` never moves; a lint peer a monorepo's project lacks is written as its version, since the catalog may
  lack it too.
- **The root's catalogs**, pnpm's, Yarn's or Bun's, are offered in the root's own steps, by the same comparison: they hold
  the version behind every `catalog:`, so a sync that read the manifests alone would call an old one current. Only a
  range that is behind changes, in place, since a YAML or JSON round-trip would reformat the project's lines: the `yaml`
  package says where each value stands (`yamlUtils.ts`), and only that text is replaced. A name the catalog lacks is not
  added, and a named catalog's moves only where a manifest takes the package from it. An alias is replaced and its
  anchor left, since other packages may use it. A file that is not YAML stops the run, as the package manager would.
- **TypeScript below `TYPESCRIPT_FLOOR` or past 6 moves unasked**, as under `--existing`, in the manifest, both its
  dependency fields included, or the catalog that holds it, with nobody to answer as well. Each project it moves is read
  as `--existing` reads one, with its `catalog:` ranges resolved and the root's TypeScript where it lists none, and gets
  the same options and notices, but none of our strictness (`movedConfigsOf`). The types installed at the root count for
  every project. Where the move ends at a framework, the run stops before any write (`requiredRunOf`). A single repo's
  own catalog moves in place too, though its Tree has none.
- **The other lint dependencies missing or behind** get their own y/N. Every other dependency stays the project's.
- **The ESLint config** is written unasked when none exists; one that differs gets a y/N and is moved to the first
  free `.bak`, so nothing is lost. Every other spelling ESLint loads moves with it, since `eslint.config.js` is read
  before `eslint.config.ts`.
- **An Expo project's `app.config.ts` is read and never written.** Where it lacks a language recorded since, the run
  prints the lines to add, spelled as `expoConfigWriter` spells them. It is read as text, since evaluating it would run
  the project's code; a list that is no plain literal counts every string of the file as declared, so the run may stay
  silent and never names a line that is there. That edit is the user's, so it fails no run.

`--yes` accepts every step. With no terminal and no `--yes`, a step that would ask writes nothing and the run exits
1, so CI cannot read a skip as a pass. Declining exits 0. Every step is asked before the first write, so a cancelled run
writes nothing.

### Birth-only and merged files

Every file outside `plugins/linteljs/`, the agent files and the ESLint config is the project's once written, and
`sync` writes none but for the ranges it asks about, and TypeScript 6 with the options a `tsconfig` needs for it.

**The build and framework configs are birth-only**: `vite.config`, `vitest.config`, `astro.config`, `next.config`,
`nuxt.config`, `react-router.config`, `metro.config`, `.babelrc`, `jest.config` and `tsdown.config`,
with the test setup beside them. Every real project outgrows them inside its first feature.

**`.github/workflows/ci.yml` is birth-only too.** A project's CI grows its own jobs, and the workflow and the
scripts it calls stay the project's together.

**`scripts/checkBannedPatterns.ts` is merged for its two lists**, `PROJECT_BANNED` and `PROJECT_SKIPPED`; the rest is
ours. A merge that cannot keep the project's part answers null, and the file is asked about: here, where a list is
missing, is not one literal, or reads a name the new file neither imports nor can.

**`package.json`, `.gitignore`, `pnpm-workspace.yaml`, `.yarnrc.yml` and `bunfig.toml` are merged artifacts**: missing
entries added, the rest kept. The last three are merged line by line, since a parse and a rewrite would drop comments and
reformat what the user wrote. A Yarn mapping or a Bun table written in braces is refused, not rewritten. Since no scaffolder runs, `.gitignore` carries the whole list, the target's official scaffolder entries
copied verbatim so an `--existing` project born from it gains nothing twice.

### What `sync` may delete

`REMOVABLE` (`reconcile/constants.ts`) names it: our `linteljs-*` rule files, `.github/hooks/linteljs.json`, the
plugin's `references/` and `codexHooks.json`, 1.x's four hook scripts and `marketplace.json`, and each path in
`PLUGIN_FILES`. A path there that the Tree does not
write goes, so a dropped agent's files do, whatever the earlier answers were. A plugin file is matched by its whole
path, so a project's own file beside ours stays. A plugin file renamed or no longer shipped leaves `PLUGIN_FILES`, and
its old path has to be added to `REMOVABLE` for a sync to delete it. The folders under `plugins/linteljs/` a deletion
empties go with it, that folder included; `.cursor/rules/` and the like may be the project's, so they stay.

A merged file the Tree does not write loses our entries and keeps the project's (`STRIPPED`, `reconcile/strip/`). An
entry is ours by its `linteljs` name, by a command under `plugins/linteljs/`, or by the markers of `AGENTS.md`; one
with neither, such as a third-party plugin or `includeCoAuthoredBy`, stays. A file goes only when it held an entry of
ours and nothing is left but what we write unnamed. One that never says `linteljs` is not parsed, so a project's own
settings with comments fail no run. The block in a project's `AGENTS.md` goes only when the root one is not written:
no agent is left then.

## The agent hooks

### One `hooks.json`, run by `node`, inside the plugin

Every hook sits in `plugins/linteljs/hooks/`, the only path both Claude Code (runs the plugin in place) and Codex
(runs a cache copy) reach, so no hook reaches the project through its own location; they walk up from
`CLAUDE_PROJECT_DIR` or the payload's `cwd`.

`codexHooks.json` is shell form, `node "${CLAUDE_PLUGIN_ROOT}/hooks/<name>Hook.ts"`, not exec form: Codex silently
drops `args` and would run a bare `node`. Codex substitutes the placeholder before any shell, so one line runs
under sh, PowerShell and cmd. Claude Code runs the same checks in process, from the module its `hooks.json` names.

The command guards pick a dialect from `tool_name`. `commandParserUtils.ts` answers the commands a line would run,
or nothing when it cannot read it, and nothing is a finding (the git guard denies, the eslint guard warns).
Substitutions and nested shells are read as the commands inside them; a computed word or opaque PowerShell
construct is denied outside a commit message. It is a guardrail, not a sandbox.

### Context: a ceiling mod and two status lines

A plugin's `settings.json` cannot set `statusLine`, so both badges go in the generated `.claude/settings.json`; a
project's own wins on `create --existing`. The ceiling is `hooks/contextCeiling.tsx` in the plugin's mod, since a
classic hook could not hold it: it ran on `PostToolUse`, after the tool, where `decision: "block"` only hands Claude a
reason, and it read a transcript Claude Code writes behind the conversation, so agents ran on to 156K to 186K. The mod
reads each loop's prompt size from its `turn.step` usage (input plus cache read and written), and on `tool.call` warns a
subagent once past `context_warn_tokens`; past `context_ceiling_tokens` it runs `context_wrap_up_calls` more calls (10
by default), each told how many are left and that they are for committing passing work and the resume note, since a
refusal at once also refused that commit, then refuses every call before it runs (a guard with `.catch`: a failed guard
refuses a subagent's call too, and passes the main session's on, since refusing it would lock the user out of their own
session). The user is told once when a subagent or the main session passes the ceiling; dropping back under clears each
and resets the count, kept in `linteljs.context`. A task's `tokenCount` sums all its output, so it is not read. A plugin
names one hooks module, so `register.tsx` registers the check band, the ceiling and the tool guards. The limits are
plugin options, which Claude Code reads from user settings alone (a project's entries are ignored), so they are the
machine's default and a project overrides them with `CONTEXT_WARN_TOKENS` and `CONTEXT_CEILING_TOKENS` in its settings
`env`, read through `$.env.get`; a value that is not a positive integer is ignored for the option. A status line command
gets no options, so the badges colour by the same two env vars, else the defaults, and a subagent row reads its own
transcript. The number is always printed, so colour is never the only cue.

### The commit gate and the generated-file guard

The gate holds a `git commit` until `check` has passed on the tree it would commit: `toolGuards.tsx` in a project,
`commitGateHook.ts` in this workspace. It answers `ask`, not
`deny`: the user sees the reason in a permission prompt and can allow that one commit. Claude Code refuses an `ask`
that nobody can answer (`claude -p`, `--permission-prompts none`, `permissions.denyInsteadOfPrompting`), and the
reason reaches the agent instead; measured with `claude -p` 2.1.330 in the default, `auto`, `dontAsk` and
`bypassPermissions` modes and under an allow rule, each refused. A background subagent's prompt goes to the main
session. What can still answer an `ask` without a person is something the user installed to answer it: an Agent
SDK `canUseTool` callback, a `--permission-prompt-tool`, a `PermissionRequest` hook or a mod's `tool.check`. A host
that documents no ask (Gemini CLI) gets a denial from `hostUtils.ts`. The tree judged is the work tree,
untracked included, snapshot as a tree object from a scratch index when the check starts, so a change mid-run
leaves the pass stale. Only the check itself counts, alone or redirected to a file outside the tree: a pipe hides
its status and a chain adds to it. A leading `cd <dir> &&` and leading literal `NAME=value` assignments count; a
wrapper does not. The project judged is the one the command runs in (`cd`, `git -C`), not the session's. The record
lives at `git rev-parse --git-path linteljs`, so it is never in the tree it describes and each worktree keeps its
own. A tree that differs from HEAD, or from the last pass, only in `.md` files goes through unchecked: prose runs no
code, and gating it costs a full run per wording fix. Only a run that finished counts: `PostToolUse` also reaches a
managed hook for a failed call, with the error text as `tool_response`, and a run moved to the background answers
with a `backgroundTaskId` before it exits, so that run stays `running` and never passes.

A project that sets `LINTELJS_GATE_WORKTREES=off` in its settings `env` lets a commit in a linked worktree (its
`--git-dir` is not its `--git-common-dir`) through unheld, and runs the check once before the branch merges; the main
working tree is held as ever. This workspace sets it.

`generatedFileGuardHook.ts` denies an edit to a file whose first line carries a generator's marker; the edit
belongs in the generator. linteljs writes no marker of its own.

### The check band, in the same plugin

`hooks/checkBand.tsx` draws the check state in the `AbovePrompt` band, registered by `hooks/register.tsx`, the one
module `hooks.json` names. Codex refuses `modules`, so its manifest names `hooks/codexHooks.json`, written when Codex is
chosen.

Generated projects ignore `plugins/linteljs/**` in ESLint and exclude it from `tsconfig.json`, since the band
imports `claude-code`, which only the engine provides; the hooks are typechecked and tested here. A project gets the
plugin files of the agents it chose, named per agent in `PLUGIN_FILES` (`assemble/write/constants.ts`), and no plugin
folder with none: a test follows each agent's wiring and imports and holds the table equal to what they reach. So no
plugin suite reaches a project, nor `commitGateHook.ts` and `checkRecordHook.ts`, which only this workspace's own
settings run. The band's suite, `checkBand.test.tsx`, sits beside the
band. `claude plugin test` runs every suite under the folder it is given and cannot select files, and the shipped
folder's Node suites do not load under it, so the gate's `test:band` step (`scripts/test-band/`) runs it on a temp
copy of the folder without its `*.test.ts`, then removes the copy.

### Cursor and Copilot: their own hooks files, the same scripts

Each host runs `node plugins/linteljs/hooks/<name>Hook.ts` from the project root. Nothing is copied per host:
`hostUtils.ts` tells hosts apart by payload shape and writes each decision in that host's words.

What runs where follows what each host can answer: the git guard denies before the command everywhere. The commit
gate runs under Claude Code only, since Cursor, Copilot and Codex report no reliable exit status, and Codex runs a
tool whose hook answers `ask`. The banned-pattern check
and generated-file guard skip Cursor, whose edit events name no answerable file; there the check runs on commit.
When Cursor also loads Claude Code's `hooks.json`, the hooks answer only on the event `.cursor/hooks.json` gives
them, decided from the payload.

`.cursor/hooks.json` is merged (shared by every Cursor hook), and so is Codex's `.agents/plugins/marketplace.json`,
which a project adds its own plugins to: an entry of ours keeps the project's policy, and its `source` is reset.
`.github/hooks/linteljs.json` is owned outright. VS
Code's Local agent payloads are undocumented, so nothing relies on them.

### Gemini CLI and Antigravity: one AGENTS.md, hooks for Gemini CLI only

`AGENTS.md` is the one adapter for Codex, Gemini CLI and Antigravity; Gemini CLI reads it through `context.fileName`
with `GEMINI.md` still listed. A second adapter would load twice in Antigravity, which reads both.

Gemini CLI denies before the tool and adds the eslint and banned-pattern findings as context after, since an
`AfterTool` block replaces the result. No commit gate: no documented exit status. `.gemini/settings.json` is
merged. Antigravity gets the rules in `.agents/rules/` (`trigger: glob` or `always_on`), and no hooks or MCP until
it documents a schema.

### Rules: one reference, a file per agent

The plugin's `references/` hold each rule. Copilot and Antigravity get the rule whole in their own folder. Cursor
gets a stub that mentions the reference: its docs say the agent opens a mentioned file with its tools, the text is
never inlined. No root `copilot-instructions.md` and no `linteljs.mdc`: each only repeated the `AGENTS.md` both
tools read. Measured with a canary rule, 3 runs each:

- **Claude Code**: an `@path` stub hit 3/3, but its body loads unconditionally and defeats `paths:` (an
  out-of-glob file hit 2/2 for the stub, 0/2 inline). A plain markdown link hit 1/3. A nested `CLAUDE.md` loads
  on demand, 3/3.
- **Copilot**: inconclusive. The only model available ignored even the repo-wide instructions, 0/3 inline and
  0/3 stub.
- **Cursor, Codex, Gemini CLI, Antigravity**: docs only, not installed. Cursor's `@file` and Codex's references
  are hints; Gemini CLI documents `@file` expansion.

A copy is deduplicated per framework: in a monorepo `repo-structure.md` and `testing.md` become
`<rule>.<framework|package>.md`, and every other rule is one file globbed, root-relative, over the project
directories it serves. A copy keeps a line any of its projects writes, and when only some do, it names their
directories on the line (`apps/site` only: ...), so a shared copy is true for each project.
A monorepo of one keeps these names, so
`sync --add` orphans no copy; a single layout keeps `repo-structure.md`. Claude Code keeps the skill references,
scoped by each project's nested `CLAUDE.md`, with no nested `.claude/rules/`. Antigravity's root-relative
`globs:` are unverified.

## Comments

A comment states a why the code cannot: a measurement, an upstream issue, a constraint, a deliberate deviation, in
one or two lines. Never what the next line does, never history; a decision worth a paragraph lives here and the
comment points at it. Exported API in the two ESLint packages keeps a one-sentence doc where the name does not say
what a value means.

## One shape for every ring

A ring is named for what its members are, or for the world it reaches. A subject is a kebab-case directory with one
entry named for it, its suite, its own `constants.ts` and `utils/`. The entry takes the singular of whatever names
the kind: the ring (`spawns/` gives `gitSpawn`), the group where one changes it (`choices/read/` gives
`catalogReader`), or nothing where a ring has no one kind (`terminal/argv/argv.ts`).

`src/meta.test.ts` holds every ring in one table against `src/rings.ts`, since the assertions are identical, and
refuses a barrel export nothing outside the ring takes.

**`eslint-config` takes the same shape** (`layers/<name>/<name>Layer.ts` and so on). The suffix is on the file, not
the export (`baseLayer.ts` exports `base`): renaming an export would be a breaking change bought for symmetry. Its
`meta.test.ts` holds the tsdown entries to `exports` one to one, since a subpath with no entry builds, typechecks
and publishes.

**`templates/` is laid out as the destination.** `project/` is what every project receives, `workspace/` what a monorepo
adds, `shells/` each target's files, `fragments/` the rule bodies, `schemas/` the published mirror.

### One code file, one test file

`pnpm test:isolated` holds each source to the suite beside it, since the merged run hides a module covered only by
another file's test. A file with no suite is either a `constants.ts` that is data only (a table asserted equal to
itself proves nothing) or a pure re-export barrel, told by its source. Anything else without a suite fails. The
package-wide suites are named in `.claude/rules/repo-structure.md`.

## Composed template files, written at build time

A file that differs per answer in a few lines is authored once, as a base module and one option module per
answer under `templates/codegen/compose-sources/`, and the composed copies under `shells/` are committed. The
gate's `compose` step (`scripts/compose/`) writes every one and fails when that changed a committed file, as
`tailwind-styles` and `css-markup` do. Nothing composes at run time: `create` copies files and carries no parser,
and `typescript` stays out of its runtime path.

**The engine is a private package.** `packages/compose` (`"private": true`) is never published and no package
depends on it; only the step imports it. It is not part of `create`, whose tarball would carry it, and not
`@linteljs/core`, which generated projects install. It keeps its own suites, the 100% coverage bar and a
mutation job in `audit.yml`. Its suites read the shipped files and sources from `../create/templates/`, and
`buildGroups` and the framework groups from `../eslint-config/src/`, by relative path; `stryker.config.mjs` links both packages beside the
sandbox so those paths hold there too.

**One table, read twice.** The step and the suites both read `SUBJECTS`, with the variants derived from the files
under `shells/`, so a composition cannot be written and not tested. Deriving them could also lose one in silence, so
one test pins each subject's variant count as a literal.

**Trust is declared, never inferred.** The engine moves an option's code into the base only where it proves the
move keeps the meaning: a member read is plain only when the engine sees the member written, in the option or
a source the step hands it in `modules`, or the module is named in `plainData`; a call may be moved past other code only when its module is named
in `pureCalls`; the members a trusted call returns are plain only when its module is in both. The two lists are
plain data per composition in the package's `SUBJECTS` table, kept in the repo, and the engine refuses anything else.

## How `check` runs

`build` first, since the packages typecheck against each other's built declarations; then the other steps at once,
each logging under `node_modules/.cache/linteljs-gate/` (ignored, so the commit gate's tree never sees it). A
failed step prints a short excerpt, so a failure reads in about fifteen lines; under `CI` it prints the whole log.

The steps are independent only because none writes what another reads. `typegen`, `schema`, `compose`, `tailwind-styles`
and `css-markup` each own their files (no file has two writers, and none reads a file another writes; the vite-react
`AppHeader` and `HomePage` copies are `compose`'s alone), and each writes only when the text differs, so on a
current tree nothing is written beside the steps that read it.

Under `CI` they run in series: a 4-core runner is saturated by `test:coverage` alone.

`test:band` runs the `claude` binary of the root devDependency `@anthropic-ai/claude-code`, pinned exactly in the
catalog, so `ci.yml` and every checkout run the same engine and its `--version` joins the step's cache key; the suite
needs no login or network. Its postinstall puts the native binary in place, hence its `allowBuilds` entry.

Tried and left out:

- **ESLint `--cache`.** It keys a file on its own text, so a type change hides a type-aware finding in an unchanged
  importer (probed with `await-thenable`).
- **Vitest `pool: 'threads'`.** Slower, and a worker cannot `process.chdir` or read a stubbed `HOME`.
- **Incremental `tsc`.** Already on.

### Gate cache

Outside `CI`, a step is skipped whole when its key matches the one stored after its last pass. The key hashes every
file `git ls-files -co --exclude-standard` lists (so the whole program, every config and `pnpm-lock.yaml`), the
gitignored inputs read all the same (both mods' `.claude-plugin/types/`, `node_modules/.pnpm/lock.yaml`), the node
and pnpm versions, and the `LINTELJS_*`, `NODE_*`, locale and `TZ` env; `test:band`'s adds `claude --version`. Only `lint` and `typecheck` leave out
`*.md`, which neither reads. Never per file, unlike ESLint `--cache`: a type changed in one file reruns the step
that fails in another. Only a pass is stored, and only when no input moved while the step ran. `CI` neither reads nor writes the gate's
cache; `LINTELJS_GATE_NO_CACHE=1` reruns every step. The commit gate still holds: a skipped step
passed on inputs identical to this tree's.

### Coverage runs in shards in CI

`ci.yml` runs `check` with `LINTELJS_GATE_SKIP=test:coverage` and the suite as four `test:shard` jobs, thresholds
off, since one shard covers about a quarter. The `coverage` job merges them with `test:merge`, which applies the one
global 100%. Four, because the slowest single file sets the floor past that and every shard pays its own install.

### `verify:shells` reads exports, `create` does not

The checks in `checksRun` run on every project `create` plans as well as in `verify:shells`. `missing-export`, which
finds a name imported from a file of the Tree that does not export it, runs in `verify:shells` alone: it reads code with
`typescript`, which the published package does not install. It holds named imports, re-exports and the names picked off
`import()`, `requireActual` and `importActual`. A package and a file a generator writes count as exporting every name.

### Created projects are proven in the cloud only

`e2e.yml` publishes the packed packages to a local Verdaccio, and `scripts/e2e/` creates projects with the packed CLI,
then installs, lints, checks and builds them. It never runs on a pull request or a laptop: every case is a real install.

- pnpm takes `verify:shells`' covering set in eight shards. Combos hold languages, agents and plugins at their
  defaults, so every other case takes all their values. npm, yarn and bun take each target's defaults.
- One Playwright case a target, and one a router, runs its suite, and so does every manager's monorepo. They take turns,
  as two apps would serve on one port.
- Every manager takes one monorepo, which then grows by `create --add` and must leave `sync` nothing to write.
- pnpm takes two projects create never made, both the small Vite app in `scripts/e2e/existing-project/`: `--existing`
  runs in each under `--yes`, which takes ESLint 10 and TypeScript 6 and keeps its Vitest 4. Its own `check` must then
  pass on its own source, suite and test config. `existing` has a root tsconfig that only references, and no package
  installed before the run. `existing-built` has a root with files that `tsc -b` builds, and Husky 8, with its packages
  installed, since the run asks its TypeScript what the root reads. Its lockfile is then cleaned as the run says to. A `target` of `vite-react` reaches both.
- Nothing in a project is edited to reach the local packages. The registry comes from the environment, and what create
  writes already exempts `@linteljs/*` from the release-age gate.
- A second create and `create --existing` are held to no write at all, by each file's time and size: `git status`
  misses a rewrite with the same content.
- `expo-doctor` only warns, since an Expo SDK patch days old turns it red.
- An Expo case with languages ends in `expo prebuild`, and the languages and direction keys of both native projects
  are read against its answers.
- `expo-rtl.yml` runs weekly and by hand: it builds one Expo project for release and drives it with Maestro on an iOS
  simulator and an Android emulator, since only a running app shows that Arabic mirrors the layout and stays so.

### The coverage badge is CI's own number

The badge reads a shields endpoint JSON, not a coverage service or a fixed 100%. On a push to `main` the `coverage`
job writes the lowest of the four merged totals and force-pushes it as the one commit of the `badges` branch, even
after a threshold failure, so a drop shows. Only that job gets `contents: write`; pull requests never publish.

## One version per shared dependency

A dependency more than one package declares reads `catalog:`, its version once in `pnpm-workspace.yaml`. Peer
ranges stay out: they are deliberately wider (`eslint` is `>=10` for a consumer). `pnpm pack` rewrites the protocol,
so releases go through pnpm; a bare `npm publish` would ship `catalog:` verbatim.

`@linteljs/create`'s `VERSIONS` is deliberately **not** on the catalog: it names versions for someone else's
project. `packageJsonUtils.test.ts` gates the one coupling, that a project is never handed something older than its
layers were built against.

## Releasing

Push a branch named for the version. That is the whole ritual:

```
bump the three package versions, and the two constants that mirror them
git switch -c v1.2.0 && git push -u origin v1.2.0
```

`ci` and `release` start from that push. `release` waits for `ci`, runs the gate, the plugin's security audit and the
smoke tests, publishes all three, then writes the tag and the GitHub release. Nothing releases off `main`.

- **One version across three packages.** One product with a one-way dependency; independent versions would be a
  matrix nothing tests. The run refuses if any package disagrees with the branch.
- **The branch is the trigger, not a tag.** A tag can be pushed onto any commit, so it never says where a release
  came from.
- **The tag is written after the publish**, so a tag means all three are on npm, and a second push to the same
  branch is refused early.
- **The branch deletes itself once the tag holds the commit**, naming `refs/heads/` in full, since a same-named tag
  makes the short form ambiguous and delete neither.
- **`release` waits for `ci` rather than reading its conclusion**: an in-progress run has none, so
  reading would pass vacuously.
- **No `NPM_TOKEN`.** Trusted publishers name this repo, `release.yml` and the `npm` environment; renaming the
  workflow breaks publishing until all three are re-registered.
- **Publish order is plugin, then config, then CLI**, so a mid-release install resolves a complete tree.
- **A version bump touches five files**: the three `package.json`s, `meta.version` in
  `packages/eslint-plugin/src/plugin.ts` (ESLint reads it off the object), and the `@linteljs/eslint-config` range
  in `packages/create/src/assemble/build/tree/constants.ts`. Tests hold both to `package.json`. Changelogs change by hand.

## Workspace lint exemptions

The measurements behind every block in the root `eslint.config.ts`, each named by a pointer at its block. An
exemption whose measurement is missing here is one to delete.

### Ignores

`dist/`, `coverage/`, `.smoke/`, `.compat/` and `reports/` are tool output (the `smoke` and `compat` scratch installs,
Stryker's HTML).

`__mocks__/fixtures/` is deliberately defective input for `eslint-config`'s tests (a cycle, an unawaited promise,
an SFC pair that cannot parse without the composed layers); linting it reports the defect each exists to trigger.

`packages/eslint-config/src/typegen.d.ts` is generated ("Rule names and options are generated, and committed") and
rewritten on every gate run, so a fix to it is overwritten. Linted, its 26,567 lines report 27,122 errors, 23,774 of
them fixable style (mostly `@stylistic/member-delimiter-style` and `quotes`) and 3,041
`@linteljs/no-inline-object-types`.

The template trees under `templates/{app,bindings,kit,shared,shells}/**` are shipped source, never imported
here. Each imports a framework this workspace does not install, or a path or alias (`@i18n`) only the generated
project has, so every import is unresolvable. A generated project's own `eslint .` judges them. Measured on
those trees: 11,861 findings in 841 of 989 linted files, 11,213 of them `no-unsafe-*` or
unresolved. `templates/codegen/` holds the `tailwind-styles` and `css-markup` input tables, whose class strings are
copied verbatim into the generated files: linted, 13 findings in 5 of 22 files, all `@stylistic/max-len`. Its
`compose-sources/` are the same shipped source in pieces.

The two Claude Code mods (the shipped check band under `packages/create/templates/project/plugins/linteljs/` and
`.claude/skills/linteljs/`) import `claude-code`, which only the engine provides. `pnpm mod-types` has the pinned
engine write the declarations, here and in CI before `pnpm check`, with `CLAUDE_CODE_PLUGIN_DIR_WATCH=1`: since
2.1.295 a `claude -p` run writes them only for a mod it watches. No other headless route was found: no npm package
ships them, and `claude plugin validate` and `test` strip types without checking (anthropics/claude-code#99771).
`pnpm typecheck:mods` checks both and `modModules()` lints what those tsconfigs check; `UNTYPED_MODS` ignores a
mod whose `index.d.ts` is missing, so a checkout that has not run `pnpm mod-types` still lints, while
`typecheck:mods` fails it.

The decisions the mod's code cannot show:

- **The check band is a copy.** `claude plugin validate` refuses an import from outside the plugin, a symlink and a
  second `modules` entry, so `checkBand.tsx` is carried byte for byte, held equal by `hooks.test.ts`. Its suite
  stays beside the shipped band only.
- **So is the context ceiling**: `contextCeiling.tsx` and the `constants.ts` it imports are byte copies held equal
  by the same test, registered with the manifest's three `userConfig` fields, so this repo's sessions get the
  ceiling without the shipped plugin installed. Its suite stays beside the shipped file.
- **It is named `linteljs`**, since the band's atom is keyed to that plugin name.
- **The CI band listens on classic events** (`classic.SessionStart`, `classic.Stop`), at most every 3 minutes.
- **One line, drawn by the CI band**, check state first; it declares its own `check` atom, since the engine
  refuses a `read` of an atom imported from another module.
- **Stale worktrees warn, never deny**: one may belong to another session's live agent. A HEAD ahead of
  `origin/HEAD` adds an `ff-only` note, since a new worktree starts at origin's default branch.
- **A refused note is swallowed**, so the spawn goes ahead.
- **Every guard carries a `.catch` that denies.** The engine drops a hook that throws and lets the call through, so a
  guard that failed would otherwise allow what it exists to refuse.

### `'**/utils/*.ts': '*Utils'`

`check-file` takes a raw glob as the naming pattern (`eslint-plugin-check-file@3.3.2`), so `*Utils` and the
`CAMEL_CASE` entry both apply and `layoutUtils` is the only shape satisfying both. Proven to fire: `stray.ts` under
`utils/` reports, `strayUtils.ts` exits 0. `ignoreMiddleExtensions` judges `layoutUtils.test.ts` as `layoutUtils`.

### The tsconfig layout

Root `tsconfig.json` is a solution (`files: []`) referencing every typechecked config, and `tsconfig.base.json`
holds the options each extends. Every linted file is owned by its nearest `tsconfig.json`, since that is the only
one the tsgo project service opens for it (and the references of a solution). Each mod's `hooks/tsconfig.json` is a
solution over the mod config (`..`) and `tsconfig.node.json`, which holds the Node hook commands, so both kinds in
one folder resolve with no composite or emit; `customTypes.d.ts` has a config extending `create`'s. `pnpm typecheck` is `tsc -b` over the root, then `typecheck:mods`; the root `tsc` bin is
`@typescript/native`'s, so that is tsgo 7.1.2. The
ESLint-ignored template trees get an editor-only config each, referenced by nothing and kept out of the tarball. The solution
extends `tsconfig.root.json` for its options only (`include: []` keeps it owning no file), so a plain `tsx` resolves
the `@` aliases from it; a `tsx --tsconfig` flag would leak `TSX_TSCONFIG_PATH` into package scripts the root spawns
and resolve there. It sets `incremental: false`, since it compiles nothing and the inherited buildinfo path is
`tsconfig.root.json`'s own (TS6377). `base()` reads `tsconfig.root.json`'s `paths`.

### `resolver: { project: 'packages/*/tsconfig.json' }`

The default resolver reads only the root tsconfig, and each package's `@mocks/*` lives in its own. Measured without
the override: 156 `import-x/no-unresolved`, every one an `@mocks/` import. `noWarnOnMultipleProjects` silences a
notice that carries no finding and advises a layout this workspace deliberately does not have.

### `@linteljs/workspace/create-rings`

The inner rings reach nothing outward. Among the inner three the direction follows `INNER_RINGS` order. The zones are
built from the ring lists in `packages/create/src/rings.ts`, so a new ring is a line there. It lives here, not in a
layer, because the ring names are this package's. Scoped to source; the suites keep the inner order through
`create-rings-tests`.

### `@linteljs/workspace/create-worlds`

A module's world is read off its imports: `node:fs` means `disk/`, `node:child_process` `spawns/`, `node:process`
`terminal/`. Nothing else may reach a world, so every disk access can be substituted and the other rings are
provably pure. Built from `WORLDS` in `rings.ts`. `node:path`, `node:os`
and `node:url` are free. `spawns/` reaches `disk/` for `isExecutableFile` alone, sync because it feeds a
`spawnSync`.

### `@linteljs/workspace/compose-pure`

The compose engine in `packages/compose/src/` takes text and answers text: the gate step reads the sources and
writes the files. The block bans `node:fs`, `node:child_process` and `node:process` there, the bans
it had as a ring of `create` under `create-worlds`, and repeats the compat pattern for the reason below. Its suites
read their fixtures and stay outside it.

### The `es-toolkit/compat` ban

Banned in every package: there was never lodash to migrate from, and its looser signatures only make a wrong call
typecheck. Measured: strict `sortBy` takes no `string[]` while `/compat`'s does, and taking it would replace
`localeCompare(left, right, 'en')` with a default comparison that reorders mixed case and moves the bytes of a written
file.

`base` carries the ban. A later block naming `no-restricted-imports` replaces earlier options wholesale, so
`create-worlds`, the last block naming it for `packages/create/src/**`, repeats the compat pattern. Probed: a compat
import and a `node:fs` import in `assemble/` are each reported.

### `@linteljs/workspace/create-config-data`

`src/config/` is data only, so it carries no suite and no coverage: asserting a table equals itself proves nothing.
A function that builds a table goes to a `utils/` at the level of its readers. The selector is the three function
node kinds, not `TSFunctionType`: a function *type* is vocabulary a ring implements. `src/types.test.ts` pins the
types redeclared from `@linteljs/eslint-config`.

### `noInlineConfig`

No `eslint-disable` here can suppress anything: a directive is inert, reported as unused, and `--max-warnings 0`
fails it. Measured: a stray directive exits 1, and one over a real `console.log` reports `no-console` as well. Root
rather than `base`: a generated project is held to this by `checkBannedPatterns.ts` at write time and on commit,
and in the layer it would make every consumer's directives inert on upgrade.

### `@linteljs/workspace/scripts`

Every script reports through the shipped logger, so this block turns `no-console` *on* for every method (options
given, since severity alone inherits the layer's `allow`), and `scripts-logger` turns it off for that logger alone,
which otherwise reports 6 findings. `base()` still stands the rule down under `scripts/` for consumers.
`runRulesRelease.ts` writes to `process.stdout`: it runs in a container with only the plugin's `dist/` and
`scripts/`.

### `@linteljs/workspace/typegen`

`typegenScript.ts` reads ESLint's own rules from `builtinRules` in `eslint/use-at-your-own-risk`, marked deprecated
with no replacement: it is the only export that hands over the core rule modules and their schemas. Without the
block: 1 finding, that import.

### `@linteljs/workspace/ast-identity`

`sonarjs/different-types-comparison` reads ESLint's branded `Rule.Node` and a field-reached plain ESTree node as
disjoint, so it calls `parent.callee === fn` impossible. Forced on: five reports across the three named files, each
comparison taken both ways under the 100% branch gate. Re-take the count; at zero the block is wrong. Files are named
one by one so a new site is added on purpose.

### `@linteljs/workspace/rule-tester`

`RuleTester.run()` registers cases at module scope, so `sonarjs/no-empty-test-file` finds no `it` call: forced on,
22 of 24 rule suites report. Wrapping the run in `describe(...)` does not satisfy it either.

### `@linteljs/workspace/e2e-source`

An inclusion. `base` treats every `e2e/` as a suite, right for a generated project. This workspace's `scripts/e2e/`
is tooling like every other script, so the root config drops `**/e2e/**` from every block.
Measured on `e2eScript.ts` with `eslint --print-config`: without the
inclusion, five rules stop reaching it (`max-lines`, `max-lines-per-function`, `no-magic-numbers`,
`@typescript-eslint/no-magic-numbers`, `sonarjs/expression-complexity`).

### `@linteljs/workspace/band-types`

`claude plugin validate` reads a plugin's state only from an inline shape in `interface PluginState`. Measured on
Claude Code 2.1.289: a named interface fails with `linteljs.check is not declared`; inline passes, and
`no-inline-object-types` reports 1 error. Off for the two `types/index.d.ts` files.

### `@linteljs/workspace/mods`

Two rules restated for `modModules()` files only.

- `no-misused-promises` with `checksVoidReturn.arguments: false`: checking async hooks against the engine's
  per-event `On` overloads stalls the rule. Measured on `repoGuards.ts`: 318 s of a 320 s run with no finding; 1.6 s
  with the option.
- `import-x/no-unresolved` ignoring `^claude-code(/testing)?$`, ambient modules the resolver cannot reach: 9
  findings without it, all such imports; `tsc` resolves them.

### `@linteljs/workspace/mod-guards`

`@linteljs/prefer-async-await` is off for `repoGuards.ts` and `contextCeiling.tsx` (shipped, and its copy in the
repo mod) alone. Each guard
ends in the engine's `on(...).catch(...)`, which answers in the hook's place when it fails: without it the engine
skips a failed guard and lets the call through. The rule reads that as a promise `.catch`. Measured: 6 findings in
`repoGuards.ts` and 1 in each `contextCeiling.tsx`, one per guard, none on a promise, and none can be written with
`await`.

### tsgo

The workspace lint takes its type information from TypeScript 7.1.2 (`@typescript/native`) through
`projectService: { EXPERIMENTAL_backend: 'tsgo' }`; `typescript` 6 still parses, and generated projects stay on 6.
Each block below was measured by removing it and running `pnpm lint`.

`@linteljs/workspace/tsgo`: `sonarjs/function-return-type` crashes the run under tsgo. It throws
`TypeError: Cannot read properties of undefined (reading 'kind')` from typescript-estree's
`native/nativeNodeAdapter.js:204` (`isHeritageTypeReference`), first at `.claude/skills/linteljs/hooks/ciBand.tsx:72`.

No file stays on the classic backend: tsgo's project service finds a file only through its nearest tsconfig (and
that config's references), so the tsconfig layout gives every linted file one (below). Measured before it, the 7 files
only root `tsconfig.json` owned went missing in 4 to 7 of 7 per `--concurrency auto` run and 1 with it off, and every
one was found once owned.

`@linteljs/workspace/tsgo-intersection`: `sonarjs/no-useless-intersection` reports `Remove this type without members
or change this type intersection` at `packages/eslint-config/src/types.ts:9`, on `RuleOptions & Linter.RulesRecord`.
It is false: `Linter.RulesRecord` is an index signature, so the intersection widens `RuleOptions` to any rule name,
which is what lets a plugin added after a layer type its rules. The classic backend does not report it.

### Coverage thresholds, in `vitest.config.ts`

The root config gates; a package's own coverage block is ignored under `projects`. One global 100% block rather
than a key per package, since a glob key takes its files out of the global thresholds and leaves an unnamed folder
ungated.

Beyond `src/`, the include takes every `utils/` under `packages/create/templates/project/`: shipped hook and gate logic
is security code. Entries stay out, since their suites spawn them under `node`, where v8 sees nothing; every decision is
in the `utils/`. Suites, declarations and `types.ts`, which have no runtime, are the only exclusions.

## Still open

Neither is a decision yet, and both are one line to change.

- **Whether a generated project takes Geist.** Additive in front of the system `--font-sans`; the cost is two
  packages in every project.
- **One measure across pages, or two.** Form fields want a narrower column than a row list. One value in the shared
  stylesheet.
