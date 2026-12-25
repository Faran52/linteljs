---
paths:
  - "packages/**/*"
  - "scripts/**/*"
  - "docs/**/*"
  - ".claude/skills/**/*"
  - "*.{ts,js,json,yaml}"
---

# Repository Structure

`packages/create/templates/fragments/claude-rules/repo-structure.package.md` is the standard: read it there, not
in a copy. The per-target files describe applications and do not apply. Below is where this workspace differs,
and where each fact is caught. Each published package has its own rule on top: `create-structure.md`,
`eslint-config-structure.md`, and `packages/eslint-plugin/CLAUDE.md`.

## Three published packages, one direction

```
eslint-plugin  <-  eslint-config  <-  create
   the rules        which layers        writes a config
                    enable them         naming the layers
```

`create` never imports `eslint-config` at runtime: it writes the package name into text, so it builds and tests
before that package publishes. The types it redeclares are held equal by `packages/create/src/types.test.ts`.

`packages/compose` (`@linteljs/compose`, `"private": true`) is the compose engine, run only at build time by the
gate's `compose` step. No package depends on it and it never publishes. It reads nothing from disk: its suites read
their fixtures from `../create/templates/` (`__mocks__/shippedTree.ts`), and its `src/` has the subjects `module/`
(`moduleCompose.ts`) and `shipped/`, a `utils/` and a `constants.ts`, held by its `src/meta.test.ts`. In `shipped/`,
`shippedCompose.ts` composes one variant through the reader it is handed, `utils/variantUtils.ts` derives a
subject's variants from the paths and names it is handed, and `SUBJECTS` in its `constants.ts` joins one data-only `subjects/<shell>/constants.ts` per shell over the import
groups in `subjects/constants.ts`. The suites read the same table, pin each subject's
variant count, and hold each group table equal to `eslint-config`'s `buildGroups`.

## Files, everywhere

- **A subject is a kebab-case directory** holding one entry named for it in camelCase, its suite, a
  `constants.ts` for a table it alone reads, and a `utils/` for helpers only it reads. No loose files at a
  ring or group root beyond the barrel, `registry.ts` and `constants.ts`. Caught by each package's
  `src/meta.test.ts`.
- **A barrel re-exports what other rings reuse, and only its own ring's code.** A folder local to one subject
  has none, and a `utils/` folder never does, local or shared: their readers import the file. Generated
  projects get the same rule from `repo-structure.standard.md`.
- **One code file, one test file beside it.** A data-only `constants.ts` and a pure re-export barrel have none.
  Caught by `pnpm test:isolated`, which also fails a `constants.ts` with a function or branch.
- **`constants.ts` holds data only**, never a function. A table of functions goes in a `utils/` module.
- **A helper sits at the level of its readers and no higher**: the subject's `utils/` for one reader, the
  group's or ring's `utils/` for several, `packages/create/src/utils/` for several rings.
- **`*Utils.ts` on every file in a `utils/` directory** (`ruleUtils.ts`, not `ruleApi.ts`). Caught by the
  `naming` map in the root `eslint.config.ts` (`**/utils/*.ts` to `*Utils`). Generated projects follow it too.
- **Size**, counted in lines of code with blanks and comments free: a function at most 350, a code file 500,
  components included, a file under `utils/` 800. Tests, `__mocks__/` and e2e are exempt. Caught by `max-lines`
  and `max-lines-per-function` in the `base` layer, the same limits a generated project
  gets; `docs/DESIGN.md` carries the measurement.
- **Coverage is 100% on all four metrics** in every package, with no ignore comment. Delete an unreachable
  line rather than ignore it. Caught by `scripts/checkBannedPatterns.ts`, which bans every `v8`, `c8` and
  `istanbul` ignore in `packages/*/src`.

## Scripts

Each script is `scripts/<group>/<kebab>/<camel><Group>.ts` with its own `utils/*Utils.ts` and `constants.ts`
(`packages/eslint-plugin/scripts/audit/real-code/realCodeAudit.ts`). A `scripts/` with no groups suffixes
`Script` (`scripts/verify-shells/verifyShellsScript.ts`). Repo tooling carries no suites, root or package `scripts/`
alike.
Helpers several scripts read go in the nearest shared `utils/`, the root `scripts/utils/` for all packages.
Every script reports through the shipped `packages/create/templates/project/scripts/utils/loggerUtils.ts`
(`@linteljs/workspace/scripts-logger`) and runs as `tsx <path>`, which resolves the `@` aliases from the tsconfig
in the working directory.
`scripts/checkBannedPatterns.ts` stays flat and on plain `node`: the banned-pattern hook looks for it at the path
a generated project has, and it runs the shipped checker less this workspace's `SKIPPED` list.
`scripts/e2e/` is what `e2e.yml` runs: `caseUtils.ts` lists the cases, `registryUtils.ts` serves the packed packages and
`runUtils.ts` takes one case through its steps. Here it only lists: `pnpm e2e --list --manager pnpm --shard 1/8`.
`scripts/expo-rtl/` creates the Arabic Expo project that `expo-rtl.yml` builds and runs on an iOS simulator and an
Android emulator, and `rtl.flow.yaml` is the Maestro flow that checks it there. Cloud CI only.
`packages/create/scripts/write-schemas/` writes the config schema's two copies and `create`'s `vocabulary.ts` from
`templates/common/questions.json`; the gate's `schema` step fails when that changed a committed file.
`scripts/tailwind-styles/` writes each shell's, `app/` and `kit/` tree's `styling/tailwind/**/X.styles.ts` from the tables in
`templates/codegen/tailwind-sources/`, one tree per `TARGETS` entry in its `constants.ts`; the gate's
`tailwind-styles` step fails when that changed a committed file.
`scripts/css-markup/` writes each css copy of a markup file (`[<drawer>/]styling/atomic/src/X.tsx`, the stylex and
tailwind group, to `[<drawer>/]styling/css/src/X.tsx`) from the class maps in `templates/codegen/css-sources/`,
one tree per `TARGETS` entry; the copy imports its `X.css` and carries plain classes. A file `compose` writes, and
the markup it would copy, is never a `TARGETS` entry: each file has one writer. The gate's `css-markup` step
fails when that changed a committed file. `scripts/compose/` writes each composed file under `shells/` from its
base and option modules in `templates/codegen/compose-sources/` through `packages/compose`, one row per base in that
package's `SUBJECTS` table (the shell, the composed path below the question folders, the question values it needs,
the question each option follows, `plainData`, `pureCalls`, `modules`, import groups). A parameter's option is
`<param>.<value>.<ext>` beside the base; `default` names the one value the default module `<param>.<ext>` serves, or
`files` maps every value to its file. `utils/treeUtils.ts` lists and reads the tree for it. The gate's `compose` step fails when that changed a committed file. `scripts/utils/codegenUtils.ts` holds
what the three share.

## `packages/create/templates/`

Outside `src/`, laid out as the destination: `project/` is the tree a project receives, `workspace/` what a monorepo
adds at its root and in each project, `common/` the manifest and the share every tree takes, `shells/`, `shared/`,
`bindings/`, `app/` and `kit/` the question/value trees (a folder serving several values of one question takes a group
name, listed under `groups` in that question folder's `share.json`), `fragments/` the rule bodies the agent files are
written from, `schemas/` the mirror of the root `schemas/` published by raw URL (`answers/utils/schemaUtils.test.ts`
holds them equal), `codegen/tailwind-sources/` one tailwind strings table per component, `codegen/css-sources/` one css
class map per component, and `codegen/compose-sources/` the bases and option modules the compose step reads, all
repo-only: `create` never reads `codegen/` and `package.json` excludes it from the tarball. It cannot live under `src/`:
it holds TypeScript for frameworks this workspace does not install and files named `*.test.ts`.

How a template file is authored once and placed per shell, with no copies: `template-authoring.md`.

## `__mocks__/` and suites with no source

- `__mocks__/` sits at each package root, aliased `@mocks/*` in that package's tsconfig.
  `packages/eslint-config/__mocks__/fixtures/` holds the defective input the layer tests lint.
- The shipped scripts' suites (`checkBannedPatterns.test.ts`, `typecheckStaged.test.ts`, and each of their
  `utils/`) and the hook suites sit beside what they test under `templates/project/`, one per shipped file,
  excluded from the tarball by `package.json`. The hook suites share `packages/create/__mocks__/runHook.ts`.
- Suites named for what they cover rather than one file: `meta.test.ts` in each package (the tree, and in the
  plugin the published surface against `__mocks__/ruleMetadata.json`), the plugin's `ruleModules.test.ts` and
  `fixerSafety.test.ts`, `create/src/types.test.ts`, and `hooks.test.ts`. `pnpm test:isolated` skips exactly
  these, listed in `scripts/isolated-coverage/constants.ts`.

## The repo mod

`.claude/skills/linteljs/` is this repo's own Claude Code mod. The engine finds the plugin folder there with no
`settings.json` entry; `hooks/hooks.json` names one module, `register.tsx`, which registers the four below. It is
named `linteljs` because the check band's atom belongs to plugin `linteljs`. Its gate is
`claude plugin validate .claude/skills/linteljs`, plus `pnpm typecheck` and `pnpm lint`:
each mod folder (this one and the shipped plugin) carries a `tsconfig.json`
extending the engine's `.claude-plugin/types/tsconfig.json`, then the root `tsconfig.mod.json`'s strict flags.
`pnpm mod-types` has the pinned engine write those types (gitignored, never packed), and CI runs it before
`pnpm check`; `scripts/typecheck-mods/` runs `tsc` on both, failing without them. `hooks/checkStatusHook.ts` is a classic hook
command, checked as Node code by the `hooks/tsconfig.node.json` beside it (`hooks/tsconfig.json` is a solution over
that and the mod config). The root `eslint.config.ts` lints the files each mod's
tsconfig checks, and ignores them where the types are missing.

- **Check band**: `checkBand.tsx` is a byte copy of the shipped band under
  `packages/create/templates/project/plugins/linteljs/hooks/`, held equal to it by that folder's `hooks.test.ts`;
  change the shipped file, then copy it. Its suite, `checkBand.test.tsx`, lives only beside the shipped band. `claude
  plugin test` runs every `*.test.ts(x)` under the folder it is given and cannot select files, and the Node hook
  suites fail there, so the gate's `test:band` (`scripts/test-band/`) runs it on a temp copy of the shipped folder
  without its `*.test.ts`, with the root devDependency `@anthropic-ai/claude-code`. `checkStatusHook.ts` runs the
  shipped script. `register.tsx` takes only its refresh (`registerCheckRefresh`): the CI band draws the check state
  on its line.
- **Context ceiling**: `contextCeiling.tsx` and the `constants.ts` it imports are byte copies of the shipped
  files beside the band, held equal by the same `hooks.test.ts`; change the shipped file, then copy it. Its suite,
  `contextCeiling.test.tsx`, lives only beside the shipped file, and the manifest carries the same three
  `userConfig` fields (`context_warn_tokens`, `context_ceiling_tokens`, `context_wrap_up_calls`) for `options`.
- **CI band** (`ciBand.tsx`): main's latest `ci` and `audit` runs from `gh run list` and the GitHub
  Actions component from githubstatus, refreshed on `classic.SessionStart` and `classic.Stop` at most every 3
  minutes. One line, `◐ check stale  │  main  ci ✓  audit ✗  │  actions ✓`: each glyph coloured (✓ green,
  ✗ red, ◐ yellow, ○ gray) from the shipped band's `MARKS`, a segment with nothing read left out.
- **Repo guards** (`repoGuards.ts`, deciding through `utils/guardUtils.ts` and `utils/shellUtils.ts`):
  - read guard: a `Read` or shell read of a file too large or noisy to take whole is denied with the targeted tool;
  - no polling in subagents: `Monitor`, sleep loops and `watch` from a subagent are denied;
  - banned text: an `Edit`, `Write` or staged diff adding a registry mirror URL, a coverage ignore or a Stryker
    disable comment is denied, outside the files that hold them as data;
  - at `git commit`: a `*.tmp.ts` staged or at a root, banned text in the staged diff, and a message commitlint
    refuses each deny the commit;
  - at a worktree agent's spawn: leftover worktrees no live agent owns are a warning, and a HEAD that differs
    from `origin/HEAD` prepends an `ff-only` note to the agent's prompt.

## `docs/` and the root

- `docs/DESIGN.md` holds decisions the code cannot show, the non-goals, and "Workspace lint exemptions"; every
  block in the root `eslint.config.ts` names its section there. `docs/CONTRIBUTING.md` is for people.
  `docs/assets/` holds what a README shows by raw URL on `main` (`logo.svg`, the Mark); no tarball ships it.
- Root config: `eslint.config.ts` (the workspace's own lint, built from the layers' source), `vitest.config.ts`
  (one project per package, the coverage thresholds), `tsconfig.json` (the solution referencing every typechecked
  config), `tsconfig.base.json` (the options each extends), `tsconfig.root.json` (root scripts and configs),
  `pnpm-workspace.yaml` (the `catalog:` versions), `lint-staged.config.js`, `commitlint.config.js`, `.husky/`,
  `.claude/settings.json` (the shipped hooks, run from `templates/project/plugins/linteljs/hooks/`),
  `stryker.parts.mjs` (what every `stryker.config.mjs` shares: the runner, the reports, the `STRYKER_PART` split).
