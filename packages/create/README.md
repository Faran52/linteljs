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

1. **Write:** ESLint and Stylelint config, `package.json`, TypeScript config, `.gitignore`, `.gitattributes` (LF on
   every platform, which Git for Windows would check out as CRLF), `linteljs.config.json`, the manager's config
   (`pnpm-workspace.yaml`, `.yarnrc.yml` or `bunfig.toml`), the agent plugin and hooks, git hooks and commit checks,
   the CI workflow, test setup, the starter source and its tests, and a `README.md` with the project's commands and a
   section per agent you picked. `.vscode/extensions.json` recommends the ESLint extension, Stylelint's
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
| Project name | positional | a valid npm package name, scoped or not; the directory drops the scope | asked in a terminal, else the directory's |
| Repository layout | `--layout` | `single`, one package at the root; `monorepo`, apps in `apps/` and packages in `packages/` | `monorepo` |
| Framework | `--target` | `vite-react`, `next`, `vite-vue`, `nuxt`, `sveltekit`, `vite-solid`, `angular-cli`, `astro`, `vite-crx`, `expo`, `typescript` | `vite-react` |
| Browser | `--browser` | `chrome`, `firefox` (vite-crx) | `chrome` |
| Package for | `--browsers` | `chrome`, `firefox` (vite-crx); each one past the main browser gets its own manifest | the main browser |
| Surfaces | `--surfaces` | `popup`, `background`, `devtools-panel` (vite-crx) | `popup,background` |
| UI framework | `--hosted` | `react`, `vue`, `svelte`, `solid` (vite-crx, astro) | none |
| Testing | `--testing` | `vitest`, or `jest` on expo, through `jest-expo`; each target takes its own runner alone | `vitest`, `jest` on expo |
| E2E testing | `--e2e` | `playwright` (not on expo, vite-crx or typescript): `playwright.config.ts`, a first spec in `e2e/` and an `e2e` script, outside `check`; `maestro` (expo only): flows in `e2e/` and an `e2e` script, outside `check` | none |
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

## Layouts

A terminal run asks for the repository layout after the name. `--layout` answers it for a run that asks nothing.
`linteljs.config.json` records it as `layout`.

- **`monorepo`**, the default, holds 1 to 20 projects in `apps/` and `packages/`, under a root package that holds the
  tooling they share. `create --add` gives it one more.
- **`single`** is one package at the root of the repository, of any target.

```bash
npx @linteljs/create my-app --layout single --target next
```

### A single package

Everything sits at the root: the source, the configs, `package.json`, `linteljs.config.json`, the git hooks, the CI
workflow and the agent files. `package.json` takes the run's name, with its scope: `create @me/thing --layout single`
writes `@me/thing` in `thing/`. It holds each version itself, with no catalog, and its scripts are the project's own, so
`dev`, `build`, `test` and `check` run directly. On pnpm a `pnpm-workspace.yaml` still holds the install settings, and
names no packages.

The questions are the same as for a monorepo's project. `sync` updates it. `--project` beside `--layout single` is
refused, and so is `--add` in a project that records it.

### A monorepo

Each project is an app in `apps/<name>/` or a TypeScript package in `packages/<name>/`. The run's name is the
workspace's, and names the root package `<name>-workspace`. Without `--project` it holds one project under that same
name. A project name is kebab-case, unique, and not the root package's. It may have a scope: `--project @me/ui` writes
`packages/ui/` or `apps/ui/`, and `@me/ui` is the name in its `package.json` and in the commands of the README.
`linteljs.config.json` records `ui`, so two projects cannot differ by scope alone. `create @me/shop` names its one
project `@me/shop` too.

In a terminal, `create` asks how many projects a monorepo has, then each one's name, framework and questions in turn,
and the type safety, agents and plugins questions once. A count of 1 is that one project under the run's name.

```bash
npx @linteljs/create shop --project web --target next --styling tailwind \
  --project mobile --target expo --project core --target typescript
```

Each `--project <name>` opens a project, and the answer flags after it apply to it alone; `--type-safety`,
`--agents` and `--plugins` apply to the workspace wherever they sit. A run with `--project`
takes every answer from its flags and the defaults and asks nothing, with or without `--yes`. `--target typescript`
opens a package, and a `--project` with no `--target` is a `vite-react` app.

`create --add <name>`, run in the workspace root, writes one more project:

```bash
npx @linteljs/create --add admin --target next --styling tailwind
```

It takes the answer flags, or `--yes` for a `vite-react` app, or asks the framework and its questions in a terminal.
The workspace's answers and its package manager are the ones `linteljs.config.json` records, so `--type-safety`,
`--agents` and `--plugins` are refused beside it.

The root holds one version catalog (pnpm and Bun), one set of install settings, one `linteljs.config.json` and
one set of agent files, each for every project. Its `package.json` runs the projects' scripts:

- `build`, `test` and `check` run in each project that has the script. `check` covers the root's own files first.
  `build` and `check` run a package before the apps that depend on it. Among packages npm goes by name, not by what depends
  on what.
- `lint:fix` covers the root's own files, then every project's. `lint` and `typecheck` cover the root's alone.
- `dev` starts every project's `dev` at once, and one that fails leaves the others running. npm has no way to run
  projects side by side, so there it is `scripts/startProjects.ts`, which has no dependency. Expo's server is its own
  `start`, which no root script runs.

## Updates

```bash
pnpm dlx @linteljs/create sync
pnpm dlx @linteljs/create sync --yes
```

linteljs sets up new projects only: `create` writes a monorepo or a single package, `create --add` gives a monorepo one
more project, and `sync` brings either up to date. A project from 1.x is not read.

Run `sync` through the project's own manager, `pnpm dlx`, `npx`, `yarn dlx` or `bunx`: npm refuses `npx` in a
project whose `devEngines` names another manager, as a generated one does. The generated README names the one to use.

The package manager's file gets a rule that a release waits two days before it installs, unless you have such a rule.
pnpm holds `pnpm-lock.yaml` to it as well, so where yours has a newer release the next `pnpm install` is refused. Run
`pnpm purge --lockfile`, which deletes the lockfile and `node_modules`, and install again, or wait until that release is
two days old. `create <name>` and `create --add` say so when they add the rule beside a `pnpm-lock.yaml`.

`create` over a project linteljs wrote, one with a `linteljs.config.json`, writes nothing and exits 1, whatever its
answers. `sync` updates it, and in a monorepo `create --add <name>` writes a new project.

`create <name>` over any other directory that holds files writes each file it lacks. `package.json`, `.gitignore` and
the package manager's file are merged; `.vscode/extensions.json` gains the recommendations it lacks, never one it lists
as unwanted, and stays as it is where it holds a comment; your source, a build or framework config, a test setup,
`README.md`, `.gitattributes` or a CI workflow stays as it is; any other file that differs, such as `tsconfig.json` or
`.husky/pre-commit`, is replaced after a y/N, or under `--yes`, with yours kept as a `.bak`. The question names each
`.bak`; under `--yes` the run prints a line for each file it moved. In each `package.json` it replaces your scripts, package versions and fields that
share a name with its own, such as `dev`, `react`, `type`, `engines` and `packageManager`, and prints each it changed or
removed with its old and new value, the version behind a `catalog:` included. In `pnpm-workspace.yaml` it does the
same for the `catalog` versions it shares with yours and for `ignoredBuiltDependencies`, which it drops. Your other
settings there, and all in `.yarnrc.yml` and `bunfig.toml`, stay, but for a pin on `typescript` in `overrides`,
`resolutions` or `pnpm.overrides`, or under `overrides` in `pnpm-workspace.yaml`, on one line or several, which moves to
our range where it would install another, and the run names each one. A pin for one package alone, such as
`knip>typescript`, stays.
It does not look for imports of the lint packages it removes, so put back any your code uses.

`sync` stops first where TypeScript can install as another version than 6: in a `package.json`, in the catalog entry
one takes, or in a pin (`overrides`, `resolutions` or `pnpm.overrides`). That is a range below or past 6, one that names
no version, such as `latest`, and one that lets TypeScript 7 in, such as `>=6`. It writes nothing, exits 1 and names
each file, its range and the one to write. Otherwise it takes four steps:

1. `plugins/linteljs/` and the agent files are linteljs's, so they are rewritten without asking: the rules and
   each agent's `linteljs-*` rule files, linteljs's entries in the settings files you share with it, and the block
   between `<!-- linteljs:begin -->` and `<!-- linteljs:end -->` in every `AGENTS.md`, whose other text is yours.
   A file of ours that nothing needs now, such as a dropped agent's, is deleted, and the run names each one: a file
   linteljs ships in `plugins/linteljs/`, anything in the plugin's `references/`, a `linteljs-*` file in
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
3. The peers `@linteljs/eslint-config` needs that are missing or behind get their own y/N, the root's with those
   behind in its catalog; on yes a missing one is written to `package.json`, one behind is updated where it stands,
   and the `<pm> install` to run is printed.
4. A missing ESLint config is written without asking. One that differs from what linteljs would write gets a
   y/N; on yes it moves to the first free `.bak`, `.bak.1` and so on, in whichever spelling ESLint loads it, and a
   fresh `eslint.config.ts` is written.

`app.config.ts` of an Expo project is yours too: where it lacks a language you added to `linteljs.config.json`, `sync`
prints the lines to add and where they go, and leaves the file as it is.

Every step is asked before the first write, so Ctrl+C at one leaves the repository as it was. `--yes` accepts every
step. Without a terminal and without `--yes`, a step that would ask writes nothing, the run says so on stderr and
exits 1. Declining a step exits 0. Nothing else is touched: your other dependencies and
scripts, every `tsconfig.json`, `.github/workflows/ci.yml`, the build and test configs, a `CLAUDE.md` with text of your own (a
missing one is written), the text of an `AGENTS.md` outside its linteljs block, `linteljs.config.json`, your README and the
starter source are yours after `create`.

In a monorepo `sync` covers every project, then the root, each with its own questions. A project the config records
whose folder is gone, or holds no `package.json`, gets nothing written: the run names it, and you take it out of
`projects` in `linteljs.config.json` or restore its folder. `--add` does the same.

In a monorepo, `create --add <name>` or `sync --add <name>` writes a new project: a TypeScript package to
`packages/<name>/` for `--target typescript`, any other target's app to `apps/<name>/`. It writes the project's own
files, appends the project to the `projects` of `linteljs.config.json`, adds what the project needs to the root files
every project shares (the root `package.json`, `.gitignore`, `.vscode/extensions.json` and the package manager's own
file), rewrites the agent files for every project, then runs `<pm> install` so the lockfile takes it (`--no-install`
skips that) and `eslint --fix` over the new project alone. No other project's source or config is touched. The root
`package.json` and the catalog of a pnpm or Bun workspace only gain what they lack: every script, dependency, field
and catalog version keeps its value, but for a pin on `typescript` that would install another than the setup takes,
which moves as under `create <name>`. Where the new project needs an exact or tilde version and your catalog holds
another, as with Expo's, its own `package.json` says that version instead of `catalog:`. A workspace with an Expo
project runs on the one React that Expo pins: a new React project takes it, and adding Expo prints which of your
projects must move to which version and leaves them as they are. A `.yarnrc.yml` or `bunfig.toml` is merged the same
way, without asking: it takes the keys and list entries it lacks. `<name>` is kebab-case, with a scope or not, and the
run refuses a directory with no `linteljs.config.json`, a single package, a name the config already records or `apps/`
or `packages/` already holds, the root package's name, and a 21st project.

## Agents

`plugins/linteljs/` holds one plugin every chosen agent reads: the rules as skill references, and hooks that deny
banned git operations, warn when ESLint runs without `--fix`, check each file an agent writes for banned
patterns, and deny an edit to a file whose first line marks it generated. The hooks inspect commands, never run them.
In Claude Code a commit is held until the project's `check`
has passed on the work tree it would commit: run at the repository root, on its own, after a leading `cd <dir> &&`, or redirected to a
file outside the work tree (`check > /tmp/check.log 2>&1`), never piped or chained; one project's `check` never counts; a change only to `.md` files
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
reference to read; Copilot's and Antigravity's hold the rule whole, so neither has to follow a link.
`repo-structure` and `testing` get one copy per framework, named `<rule>.<framework>` or `<rule>.package`, and
each project gets its own `AGENTS.md` with its facts, and a `CLAUDE.md` that imports it for Claude Code.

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
