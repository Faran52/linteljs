# @linteljs/create

[![Build Status](https://img.shields.io/github/actions/workflow/status/Faran52/linteljs/ci.yml?branch=main&logo=github&style=for-the-badge)](https://github.com/Faran52/linteljs/actions/workflows/ci.yml)
[![Coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FFaran52%2Flinteljs%2Fbadges%2Fcoverage.json&style=for-the-badge)](https://github.com/Faran52/linteljs/actions/workflows/ci.yml?query=branch%3Amain)
[![npm](https://img.shields.io/npm/v/@linteljs/create.svg?style=for-the-badge)](https://www.npmjs.com/package/@linteljs/create)
[![Node](https://img.shields.io/node/v/@linteljs/create?style=for-the-badge)](https://www.npmjs.com/package/@linteljs/create)

Create a TypeScript project that starts with a passing gate: a starter app with its tests, ESLint flat config,
Stylelint, TypeScript settings, git hooks, and coding-agent rules and hooks.

<details open>
<summary>npm</summary>

```sh
npm create @linteljs my-app
npx @linteljs/create my-app
```

</details>

<details>
<summary>pnpm</summary>

```sh
pnpm create @linteljs my-app
pnpm dlx @linteljs/create my-app
```

</details>

<details>
<summary>yarn</summary>

```sh
yarn create @linteljs my-app
yarn dlx @linteljs/create my-app
```

</details>

<details>
<summary>bun</summary>

```sh
bun create @linteljs my-app
bunx @linteljs/create my-app
```

</details>

Either line works: the first is the manager's `create` alias, the second runs the package directly. Then
`cd my-app` and run `check` (`npm run check`, `pnpm check`, and so on).

## Requirements

- Node `^22.22.2 || ^24.15.0 || >=26` to run `create`, which refuses any other.
- Node 22.18.0 or newer in the project it writes: the first 22.x release that strips types by default, so the
  project's TypeScript scripts and hooks run with plain `node`.
- The manager that runs `create` becomes the project's, at its exact version: pnpm 10.26+, npm 9.6.5+, Yarn 4+,
  or Bun 1.4+. A manager below its floor is refused, never upgraded; Yarn 1 is refused as not supported.
- With pnpm's `minimumReleaseAge` set, the project starts on the newest versions older than the window. To start
  on today's, pass `pnpm --config.minimum-release-age=0 create @linteljs my-app` (the kebab-case spelling; the
  camel-case one is ignored as a flag), and use the same flag for the first install.

## What a run does

It asks the questions below, then plans and checks every file before it writes one:

1. **Write:** ESLint and Stylelint config, `package.json`, TypeScript config, `.gitignore`, `linteljs.config.json`, the
   manager's config (`pnpm-workspace.yaml`, `.yarnrc.yml` or `bunfig.toml`), the agent plugin and hooks, git hooks and
   commit checks, the CI workflow, test setup, the starter source and its tests, and a `README.md` with the project's
   commands and a section per agent you picked. `.vscode/extensions.json` recommends the ESLint extension, Stylelint's
   where the project has it, and the framework's official one if there is one.
2. **Steps:** `git init` outside a repository, the package manager's install, then ESLint and Stylelint with `--fix`.
   `--no-install` leaves out the last two.

The generated `eslint.config.ts` calls `linteljs` from `@linteljs/eslint-config`, one key per layer, which fixes
the layer order. `check` runs lint, the banned-pattern check, Stylelint, the typecheck, coverage at 100%, and
the build. `.github/workflows/ci.yml` runs that same `check` on every push, on the Node major that ran `create`.

The starter is linteljs's own, not a framework scaffolder's. Every app target but the web extension gets a header with
tabs, Home, About, Version and Contact pages, and a status page for each 403, 404 and crash the target can produce.
The web extension renders none, so it asks no form library, data fetching or API mocking question. The
starter follows the system colour scheme at WCAG AA contrast in both, carries a description meta and, where a
public directory is served, a `robots.txt`. It ships the chosen languages and remembers the choice; the
server-rendered targets read it from a `language` cookie and render it from the first byte. It passes its own
`check` before you change a line.

The `typescript` target is a package with no framework: `src/index.ts` exports a tested `greeting`, `tsdown` builds
it to `dist/` with its declarations, and `package.json` carries the `version`, `exports`, `types` and `files` that
`pack` needs. It asks no styling, form library, data fetching or API mocking question.

## Questions and options

Every answer is a terminal question, a flag, or a key in `linteljs.config.json`. A question is asked only where
the target offers it. Passing any answer flag makes the run non-interactive, with defaults for the rest.

| Question | Flag | Choices | Default |
| --- | --- | --- | --- |
| Project name | positional | a valid npm package name, scoped or not; the directory drops the scope | asked in a terminal, else the directory's; with `--existing`, the name `package.json` records first |
| Framework | `--target` | `vite-react`, `next`, `vite-vue`, `nuxt`, `sveltekit`, `vite-solid`, `angular-cli`, `astro`, `vite-crx`, `expo`, `typescript` | `vite-react` |
| Browser | `--browser` | `chrome`, `firefox` (vite-crx) | `chrome` |
| Package for | `--browsers` | `chrome`, `firefox` (vite-crx); each one past the main browser gets its own manifest | the main browser |
| Surfaces | `--surfaces` | `popup`, `background`, `devtools-panel` (vite-crx) | `popup,background` |
| UI framework | `--hosted` | `react`, `vue`, `svelte`, `solid` (vite-crx, astro) | none |
| Repository layout | `--layout` | `single`, `monorepo` (1 to 20 projects under `apps/` and `packages/`; not with `--existing`) | `single` |
| Testing | `--testing` | `vitest`, or `jest` on expo, through `jest-expo`; each target takes its own runner alone | `vitest`, `jest` on expo |
| E2E testing | `--e2e` | `playwright` (not on expo, vite-crx or typescript): `playwright.config.ts`, a first spec in `e2e/` and an `e2e` script, outside `check`; `maestro` (expo only): recorded, the flows arrive in a later release | none |
| Component stories | `--stories` | `storybook` (not on vite-solid, expo, vite-crx, typescript or a plain or Solid astro); recorded, the stories arrive in a later release | none |
| Libraries | `--libraries` | `zod`, `es-toolkit`, `ts-pattern`, `t3-env` | `es-toolkit` |
| Styling | `--styling` | `tailwind`, `stylex`, `css` (StyleX not on angular-cli or expo; not on typescript) | `css` |
| Form library | `--form` | `tanstack-form` (not on vite-solid, or a plain or Solid astro), `react-hook-form` (React renderers only), or the framework's own; not on typescript or vite-crx | the framework's own |
| Router | `--router` | `react-router`, `react-router-framework`, `tanstack-router`, `single-page` (vite-react) | `single-page` |
| State store | `--store` | the stores the target offers, and the framework's own state; not on typescript, vite-crx or a Solid astro | the framework's own state, `nanostores` on astro |
| Data fetching | `--data` | `tanstack-query`, `rtk-query` (with `redux-toolkit`), `fetch`; not on typescript or vite-crx | `fetch` |
| API mocking | `--mocking` | `msw` (not on expo), `local`; not on typescript or vite-crx | `local` |
| Languages | `--languages` | `en`, `ar`, `ja`, `ko`, `zh-CN`, `zh-TW`, with English always shipped (a vite-crx target needs a popup; typescript is not asked) | none |
| Type safety | `--type-safety` | `strict`, `relaxed` | `strict` |
| AI agents | `--agents` | `claude-code`, `codex`, `copilot`, `cursor`, `gemini-cli`, `antigravity` | `claude-code` |
| AI plugins | `--plugins` | `ponytail`, `context7`, `frontend-design` | all three; `frontend-design` is left out where every project is `typescript` |

A list takes comma-separated values or the flag repeated.

```bash
npx @linteljs/create my-app --target sveltekit --libraries zod,es-toolkit
```

```text
@linteljs/create [name] [options]
@linteljs/create sync [options]

  --existing        run in this directory, which already exists, rather than making <name>/; it writes
                    the tooling and never the starter, in a single repo, so it asks no layout;
                    a 1.x lintel.config.json is not read: answer again, then delete it
  --no-install      skip the install
  --yes, -y         accept the defaults, ask nothing; sync: accept every step
  --add <name>      in a monorepo's root: write one more project, record it in linteljs.config.json
                    and install it; it takes the project answers;
                    sync --add is the same run
  --project <name>  open a monorepo project (repeatable); the project answers after it apply
                    to it alone
  --version, -v
  --help, -h
```

Without a terminal, a run needs `--yes` or an answer flag; a name alone writes nothing and exits 1. With no name
a terminal run asks for one, and `--yes` or a run that asks nothing takes the directory's. A first argument of `sync` is the command, never a project's name. Ctrl+C writes nothing.

## Monorepos

A monorepo holds 1 to 20 projects, each an app in `apps/<name>/` or a TypeScript package in `packages/<name>/`.
The run's name is the workspace's, and names the root package `<name>-workspace`. Without `--project`, a monorepo
starts with one project under that same name. A project name is kebab-case, unique, and not the root package's.

In a terminal, a monorepo asks how many projects it holds, then each one's name, framework and questions in turn,
and the type safety, agents and plugins questions once. A count of 1 is that one project under the run's name.

```bash
npx @linteljs/create shop --layout monorepo --project web --target next --styling tailwind \
  --project mobile --target expo --project core --target typescript
```

Each `--project <name>` opens a project, and the answer flags after it apply to it alone; `--layout`,
`--type-safety`, `--agents` and `--plugins` apply to the workspace wherever they sit. A run with `--project`
takes every answer from its flags and the defaults and asks nothing, with or without `--yes`. `--target typescript`
opens a package, and a `--project` with no `--target` is a `vite-react` app.

`create --add <name>`, run in the workspace root, writes one more project:

```bash
npx @linteljs/create --add admin --target next --styling tailwind
```

It takes the answer flags, or `--yes` for a `vite-react` app, or asks the framework and its questions in a terminal.
The workspace's answers and its package manager are the ones `linteljs.config.json` records, so `--layout`,
`--type-safety`, `--agents` and `--plugins` are refused beside it.

The root holds one version catalog (pnpm and Bun), one set of install settings, one `linteljs.config.json` and
one set of agent files, each for every project.

## Existing projects and updates

```bash
npx @linteljs/create --existing
pnpm dlx @linteljs/create sync
pnpm dlx @linteljs/create sync --yes
```

Run `sync` through the project's own manager, `pnpm dlx`, `npx`, `yarn dlx` or `bunx`: npm refuses `npx` in a
project whose `devEngines` names another manager, as a generated one does. The generated README names the one to use.

`--existing` applies the standard to the single repo you run it in, on the answers `linteljs.config.json` records if it
exists, else on your flags or the questions. Answer flags beside a recorded config are not used, and the run names
them. It never guesses a framework, so a run that asks nothing needs `--target`. It takes no name: the project keeps
the one `package.json` records, else the directory's.

It writes the tooling and never a starter file; `src/config/linteljs.ts`, which only the starter's page reads, is
brought up to date where you have it and never added. `linteljs.config.json`, `plugins/linteljs/` and the `linteljs-*`
rule files are linteljs's and are rewritten. `package.json`, `.gitignore` and the package manager's file are merged;
`.vscode/extensions.json` gains the recommendations it lacks, never one it lists as unwanted, and stays as it is where
it holds a comment; a build or framework config, in any spelling, a test setup, `README.md` or CI workflow you have
stays as it is; any other file that differs, such as `.husky/pre-commit`, is replaced after a y/N, or under `--yes`,
with yours kept as a `.bak`, and an ESLint config in another spelling moves aside the same way. The question names each
`.bak`; under `--yes` the run prints a line for each file it moved. `scripts/checkBannedPatterns.ts` is replaced unasked
with your `PROJECT_BANNED` and `PROJECT_SKIPPED` lists carried over; where a list reads a name only your copy declares,
or a list is missing, it is asked about like the rest. Test setup in `__mocks__/` is yours to write: where the run adds
a Vitest or Jest config that names a setup file you do not have, it says so. A project on another test runner than the
target's is refused before anything is written, as `sync` refuses it, and so is a repo whose own files list workspace
packages.

Your `tsconfig.json` keeps what decides your build: the output, module, `jsx`, `lib`, `types` and `paths` options, and
`include`, `exclude`, `references` and `extends`. The run asks, then adds the standard's checks (`strict`,
`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and the like), to the configs it references where it lists no
file of its own, keeps yours as a `.bak` and prints what changed. Comments are read and not written back, and the run
says so. linteljs's own files, `eslint.config.ts` and `scripts/`, go in a `tsconfig.linteljs.json` it references, so
your build never emits them. TypeScript your own config leaves out, such as a `tests/` folder, goes in there too, so
lint finds types for it; what your config takes in and builds stays. The run asks your installed TypeScript what that
is, so install your packages first. Where a script runs a bare `tsc -b` on a `tsconfig.json` with files of its own, the
run adds a `tsconfig.build.json` with the same files and options and has the script build that. It never overwrites one
of yours: where a script cannot be changed to it, the run says to give the folder a `tsconfig.json`. An alias is added
only for a folder you have, where your bundler follows `tsconfig` paths.

Where the run moves TypeScript from 5 to 6, some options your configs leave out would change, and your build with them.
Each `tsconfig*.json` of yours then gets the value TypeScript 5 took, only where your project shows a difference:
`types` (`["*"]`, every package under `@types`), `noUncheckedSideEffectImports` for an import of a stylesheet nothing
declares, `rootDir` where the output would land one folder deeper, `target`, `module`, `strict` where the standard does
not set it and `libReplacement`. A config with no `target` gets `es2015`, since TypeScript 6 refuses the ES5 it took
before. The run prints each value it wrote. A config that sets an option TypeScript 6 deprecates, such as `baseUrl` or
`moduleResolution: node`, keeps it and gets `"ignoreDeprecations": "6.0"`, so your build and `typecheck` still pass.
TypeScript 7 drops both, so the run names each such option with what to write instead. An option 6 no longer takes at
all, such as `target: es3`, still fails your build: the run names it and leaves it. A file that calls a package it
imports with `import * as` keeps building too: your config gets `"esModuleInterop": false`, and the run names each such
file with what to write before TypeScript 7. A config that extends a package you have not installed is named and left
too, so install your packages first. So is every config where your TypeScript range names no version, such as `latest`,
and none is installed.

Where your `tsconfig.json` only references others, a script with a bare `tsc -b` is changed to name those, such as `tsc
-b tsconfig.app.json tsconfig.node.json && vite build`, so `typecheck` covers your tests and a type error in one does
not stop your build. A build that runs your `typecheck` script gets that script's own command, since linteljs's takes
the name. The run prints each script it changes, and names any it had to leave.

`typecheck` never emits.

Where your source is not in `src/`, such as an `app/` at the root, `lint:types`, `lint:css` and the coverage of a test config
the run writes look in the folders and root files that hold it: what git tracks, less configs, tests, `scripts/` and
assets. The run says so where a gate would find nothing to check. A test config of yours keeps its own coverage list.

In `package.json`, a package is added only where a config, a script, a lint layer, a git hook or the test setup of this
run needs it, or where you name it: every answer given by a flag or in the prompt (styling, router, store, data, form,
libraries, mocking, testing, stories, e2e, hosted framework) adds its packages as well as its lint layer, and one that
is only a default under `--yes` does not. `--e2e playwright` also writes `playwright.config.ts`; the spec is yours to
write, and the run says so, and which line to change where your scripts cannot serve the app the config opens. Your own
version stays unless it is behind ours. Where ours is another major version (under 1.0, another minor), or an older one,
since the lint layers do not run on TypeScript past 6.0, the run lists every such package with both versions and asks
once. On a no, yours stay, and the run prints what it left, which files and scripts of the standard use it, what needs
the other version, and how to take it: set those versions, or run `create --existing` without `--yes` in a terminal and
answer Yes. TypeScript 6 is required, so the run takes it whichever way you answer, with what it needs in turn, and the
question says so. Where it needs a newer version of the framework your app is written in, such as Angular 22, a no stops
the run before it writes anything. A TypeScript above 6.0 comes down to it the same way. A `catalog:` range that stands
for one of those becomes a range of its own in `package.json`. So does a TypeScript range that does not say which
version it installs, such as `latest` or `<6`, or that lets TypeScript 7 in, such as `>=6`. A pin on `typescript` in
`overrides`, `resolutions` or `pnpm.overrides`, or under `overrides` in `pnpm-workspace.yaml`, on one line or several,
moves to our range where it would install another, and the run names each one. A pin for one package alone, such as
`knip>typescript`, stays. The lint config needs ESLint 10, so `check` fails on a kept ESLint 9, and `prepare` runs the
bare `husky`, which installs no commit hook on a kept Husky 8. `--yes` asks nothing and takes ours only where the setup
cannot install or run without it, such as ESLint 10, Husky 9, TypeScript 6, `@linteljs/eslint-config` 2 in a 1.x project
and what those need in turn, a lint plugin that refuses ESLint 10 among them, prints each with both versions and why,
and keeps the rest. Where one of those is the framework the app is written in, such as Angular 21 or React 18 under
React Router, it stops before it writes anything and names it, since your code may have to change: upgrade it first with
its own guide, or run `create --existing` in a terminal and answer Yes. A package released with one you keep, such as
`jest-expo` with your Expo SDK or Vitest's coverage, goes in at that one's version. Your scripts and fields stay, but
for `lint`, `lint:*`, `typecheck`, `test:coverage` and `check`, which are the standard's; your `prepare` runs after
ours, less a `husky install` where Husky 9 goes in. A hook of yours that still loads Husky 8's `husky.sh` stays, and the
run names it. The run prints each script and package of yours it changed or removed.

The package manager's file gets a rule that a release waits two days before it installs, unless you have such a rule.
pnpm holds `pnpm-lock.yaml` to it as well, so where yours has a newer release the next `pnpm install` is refused. Run
`pnpm purge --lockfile`, which deletes the lockfile and `node_modules`, and install again, or wait until that release is
two days old. The run says so when it adds the rule to a project with a `pnpm-lock.yaml`, and so do `create <name>` and
`create --add`.

The packages `@linteljs/eslint-config` replaces go: Prettier and its ESLint packages, `globals`, and what it brings
itself, `typescript-eslint`, every `@typescript-eslint/*` and `@angular-eslint/*` package, `eslint-plugin-import-x`,
`eslint-plugin-sonarjs` and `eslint-plugin-unused-imports`. So do a whole lint config that npm refuses beside ESLint 10
in some release, such as `eslint-config-next`, `eslint-config-airbnb` or `@vue/eslint-config-typescript`, and a lint
plugin with no release for ESLint 10, such as `eslint-plugin-react`, `eslint-plugin-import` or `eslint-plugin-jsx-a11y`.
A package of those two scopes stays where a file of yours other than a lint config imports it, as a rule of your own
does, or `angular.json` names it. An `.eslintrc*` file or an `eslintConfig` field stays, unread, and the run names it,
so you can carry over what you still want and delete it.

A lint plugin the setup does not list stays, such as `eslint-plugin-promise`, or `eslint-plugin-storybook` without the
stories answer. Where yours is too old for ESLint 10 or `@linteljs/eslint-config`, npm refuses the install, and the run
names it with the version it needs.

`create <name>` over a directory that already holds files rewrites, merges, keeps and asks by the same rules, and also
writes each starter file it lacks. In each `package.json` it replaces your scripts, package versions and fields that
share a name with its own, such as `dev`, `react`, `type`, `engines` and `packageManager`, and prints each it changed or
removed with its old and new value, the version behind a `catalog:` included. In `pnpm-workspace.yaml` it does the
same for the `catalog` versions it shares with yours and for `ignoredBuiltDependencies`, which it drops. Your other
settings there, and all in `.yarnrc.yml` and `bunfig.toml`, stay, but for a pin on `typescript`, which moves as above.
It does not look for imports of the lint packages it removes, so put back any your code uses.

`sync` refuses first where `package.json` installs one test runner and the target now runs another, as a React
Native project from before 2.0 does: it writes nothing and exits 1, since the suites, setup and test scripts it
would strand are yours to port. Otherwise it takes four steps:

1. `plugins/linteljs/` and the agent files are linteljs's, so they are rewritten without asking: the rules and
   each agent's `linteljs-*` rule files, linteljs's entries in the settings files you share with it, and the block
   between `<!-- linteljs:begin -->` and `<!-- linteljs:end -->` in every `AGENTS.md`, whose other text is yours.
   A file of ours that nothing needs now, such as a dropped agent's, is deleted, and the run names each one: a file
   linteljs ships in `plugins/linteljs/`, or shipped there in 1.x, anything in the plugin's `references/`, a `linteljs-*` file in
   `.github/instructions/`, `.cursor/rules/` or `.agents/rules/`, and `.github/hooks/linteljs.json`. A settings file
   you share with linteljs (`.claude/settings.json`, `.cursor/hooks.json`, `.gemini/settings.json`,
   `.agents/plugins/marketplace.json`) and `AGENTS.md` lose linteljs's entries once no agent you kept reads them,
   and keep yours; one that held linteljs's alone is deleted. A `CLAUDE.md` that says only `@AGENTS.md` goes with
   the `AGENTS.md` it imports; with any other text, or beside an `AGENTS.md` that stays, it is never touched. The
   folders of `plugins/linteljs/` this empties go too. No other file or folder is ever deleted.
2. The `@linteljs/*` versions in `package.json` that are missing or behind are shown as a table, then a y/N. A range
   that is not a version, such as `workspace:*`, is never moved. The version behind a `catalog:` is in a catalog of the
   root, so the root's own table shows the ones behind there too, and on yes they change in `pnpm-workspace.yaml`,
   `.yarnrc.yml`, or the root `package.json` on Bun. Only those versions change there. One in a named catalog
   (`catalogs`) changes where a `package.json` takes that package from it. An entry that is a YAML alias gets the
   version itself, and the anchor stays.
3. TypeScript below 6 or past it moves to 6 without a question, in each `package.json`, in both dependency fields where
   both list it, or in the catalog that holds it, and the run says so. Each `tsconfig*.json` of a project it moves gets
   what TypeScript 5 took by itself and `"ignoreDeprecations": "6.0"` where it needs them, as under `create --existing`,
   with yours kept as a `.bak`. Where 6 needs a newer version of the framework, such as Angular 22, `sync` stops before
   it writes anything. A range that does not say which version it installs, such as `latest`, one that lets TypeScript 7
   in, such as `>=6`, and a pin in `overrides` or `resolutions` move the same way. Where nothing is installed to say
   which version `latest` was, the run names the `tsconfig*.json` files it could not check.
4. The other peers `@linteljs/eslint-config` needs that are missing or behind get their own y/N, the root's with those
   behind in its catalog; on yes a missing one is written to `package.json`, one behind is updated where it stands,
   and the `<pm> install` to run is printed.
5. A missing ESLint config is written without asking. One that differs from what linteljs would write gets a
   y/N; on yes it moves to the first free `.bak`, `.bak.1` and so on, in whichever spelling ESLint loads it, and a
   fresh `eslint.config.ts` is written.

`app.config.ts` of an Expo project is yours too: where it lacks a language you added to `linteljs.config.json`, `sync`
prints the lines to add and where they go, and leaves the file as it is.

Every step is asked before the first write, so Ctrl+C at one leaves the workspace as it was. `--yes` accepts every
step. Without a terminal and without `--yes`, a step that would ask writes nothing, the run says so on stderr and
exits 1. Declining a step exits 0. Nothing else is touched: your other dependencies and
scripts, a `tsconfig.json` on TypeScript 6, `.github/workflows/ci.yml`, the build and test configs, a `CLAUDE.md` with text of your own (a
missing one is written), the text of an `AGENTS.md` outside its linteljs block, `linteljs.config.json`, your README and the
starter source are yours after `create`. A project from 1.x has no `linteljs.config.json`, so `sync` refuses it: run
`create --existing` once and answer again, then delete `lintel.config.json` yourself, as the run says.
No run reads, changes or deletes it.

In a monorepo, `sync` syncs every project, then the root, each with its own questions.

`create --add <name>` or `sync --add <name>` writes a new project: a TypeScript package to `packages/<name>/` for
`--target typescript`, any other target's app to `apps/<name>/`. It writes the project's own files, appends the project
to the `projects` of `linteljs.config.json`, adds what the project needs to the root files every project shares (the
root `package.json`, `.gitignore`, `.vscode/extensions.json` and the package manager's own file), rewrites the agent
files for every project, then runs `<pm> install` so the lockfile takes it (`--no-install` skips that) and
`eslint --fix` over the new project alone. No other project's source or config is touched. The root `package.json` and
the catalog of a pnpm or Bun workspace only gain what they lack: every script, dependency, field and catalog version
keeps its value, but for a pin on `typescript` that would install another than the setup takes, which moves as under
`--existing`. Where the new project needs an exact or tilde version and your catalog holds another, as with Expo's, its
own `package.json` says that version instead of `catalog:`. A workspace with an Expo project runs on the one React that
Expo pins: a new React project takes it, and adding Expo prints which of your projects must move to which version and
leaves them as they are. A `.yarnrc.yml` or `bunfig.toml` is merged the same way, without asking: it takes the keys and
list entries it lacks. `<name>` is kebab-case, and the run refuses a directory with no `linteljs.config.json`, a single
repo, a name the config already records or `apps/` or `packages/` already holds, the root package's name, and a 21st
project.

## Agents

`plugins/linteljs/` holds one plugin every chosen agent reads: the rules as skill references, and hooks that deny
banned git operations, warn when ESLint runs without `--fix`, check each file an agent writes for banned
patterns, and deny an edit to a file whose first line marks it generated. The hooks inspect commands, never run them.
In Claude Code a commit is held until the project's `check`
has passed on the work tree it would commit: run on its own, after a leading `cd <dir> &&`, or redirected to a
file outside the work tree (`check > /tmp/check.log 2>&1`), never piped or chained; a change only to `.md` files
needs none. Until then the commit asks you, and you can allow that one commit; a session with nobody to answer
(`claude -p`) is refused. A run moved to the background never counts as a pass. With `LINTELJS_GATE_WORKTREES=off` in the settings
`env`, a commit in a linked git worktree is not held, and the check runs once before the merge. The plugin's mod tells you once
when the session's context passes 150K tokens, warns a subagent once past 130K, and past 150K gives it 10 more tool calls to commit
passing work and update its resume note, then refuses its calls (`context_wrap_up_calls`, 0 refuses at once); both limits are plugin options in `/config` (`context_warn_tokens`, `context_ceiling_tokens`), the machine's
default, and a project overrides them with `CONTEXT_WARN_TOKENS` and `CONTEXT_CEILING_TOKENS` in its settings `env`,
which the badges follow too.
`.claude/settings.json` adds a `[CTX nK]` badge for the session and for
each subagent: green, amber past 130K, red past 150K. A status line of your own is kept. A band above the prompt
shows the gate's state for the work tree (passed, failed, running, stale or not run). The plugin is linteljs's tooling, so your
`tsconfig.json` and ESLint config leave `plugins/linteljs/` out.

| Path | Written for | Owned by |
| --- | --- | --- |
| `plugins/linteljs/` | every project | linteljs |
| `CLAUDE.md` | Claude Code | you; it imports the `AGENTS.md` beside it, and goes with it while it says nothing else |
| `.claude/settings.json` | Claude Code | you; linteljs merges its entries |
| `AGENTS.md` | every agent | you, but the block between its two linteljs markers |
| `.agents/plugins/marketplace.json` | Codex | you; linteljs merges its entries |
| `.github/instructions/linteljs-*`, `.github/hooks/linteljs.json` | Copilot | linteljs |
| `.cursor/rules/linteljs-*` | Cursor | linteljs |
| `.cursor/hooks.json` | Cursor | you; linteljs merges its hook entries |
| `.gemini/settings.json` | Gemini CLI | you; linteljs merges its hook entries and adds `AGENTS.md` to `context.fileName` |
| `.agents/rules/linteljs-*` | Antigravity | linteljs |

The rules are written once, in `plugins/linteljs/skills/linteljs/references/`. Cursor's rule files each name the
reference to read; Copilot's and Antigravity's hold the rule whole, so neither has to follow a link. In a monorepo
`repo-structure` and `testing` get one copy per framework, named `<rule>.<framework>` or `<rule>.package`, and
each project gets its own `AGENTS.md` with its facts, and a `CLAUDE.md` that imports it for Claude Code; a single
repo keeps `repo-structure.md`.

Nothing is installed on your behalf: your agent asks you to trust the directory and approve the plugin and hooks,
and the project passes its gate if you decline. Codex runs plugin hooks only once trusted through `/hooks`, and
runs a cached copy of the plugin, so reinstall it after a `sync` that changes `plugins/linteljs/`. Cursor has no
edit event a hook can answer, so there the banned-pattern check runs on commit only and the generated-file guard
not at all. Gemini CLI runs the hooks from `.gemini/settings.json` once you trust the folder. Antigravity gets
the rules and no hooks: its hooks file has no documented schema yet.

## More

[docs/DESIGN.md](https://github.com/Faran52/linteljs/blob/main/docs/DESIGN.md) carries the reasoning and the
non-goals. The config layers are
[`@linteljs/eslint-config`](https://github.com/Faran52/linteljs/tree/main/packages/eslint-config), and the rules
behind them [`@linteljs/eslint-plugin`](https://github.com/Faran52/linteljs/tree/main/packages/eslint-plugin).

## License

MIT
