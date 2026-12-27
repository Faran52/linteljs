---
paths:
  - "packages/create/**/*"
---

# `@linteljs/create` structure

`packages/create/src/rings.ts` is the one list of the rings and their direction. The root
`eslint.config.ts` builds its zones from it (`@linteljs/workspace/create-rings`, `-rings-tests`, `-worlds`,
`-config-data`) and `src/meta.test.ts` holds the tree to it, so a misplaced module fails `pnpm lint` or
`pnpm test`. `bin/createLinteljs.ts` runs the package through `@terminal`; nothing else is published.

## The rings

```
answers/    what the user chose: one record per question, the registry, the recorded config. Reads utils/, config/.
utils/      what more than one ring reads. Reads config/'s types.
config/     data only: the types and constants no ring owns. Reads nothing.
terminal/   argv, the prompters, the printer, the host and one run per command (`project-run/`, `sync-run/`,
            `add-run/`), over the pipeline.
disk/       reading and writing files.
spawns/     running a binary and waiting. Reads disk/ for isExecutableFile, never the reverse.
```

The pipeline is `REWRITE_RINGS`, which has no zones:

```
choices/    the question manifest, the shell catalog, what each question offers, the checked answers and the
            recorded config. Reads @answers and @disk.
resolve/    the Plan: each project's answers, directory (`.` for a single) and shell, the host, and `isMonorepo`,
            derived once from the `layout` answer.
prompt/     asking the questions; throws Cancelled.
assemble/   reads layers, builds the Tree and places layer files; its writers write what the answers decide, such as
            package.json, eslint.config.ts and the agent files, from the merged share. `build/tree/constants.ts` holds
            `VERSIONS`; `utils/` holds `quoteUtils.ts`, `sourceUtils.ts` (source literals), `shareUtils.ts`,
            `installUtils.ts` (the install settings of the root package.json) and `packageJsonUtils.ts`. Reads
            @choices and @disk.
verify/     pure checks over a composed Tree (`constants.ts`: every write with its source, every share read),
            each `check/<subject>/<subject>Check.ts` answering every Finding: path-collision, name-token,
            missing-file, unresolved-import, share-clash, missing-export; `run/checks/checksRun.ts` runs all but
            missing-export, which `verify:shells` alone runs, since it reads with `typescript`. Reads @assemble.
reconcile/  the Tree against the disk: `constants.ts` holds `POLICY` and `REMOVABLE`, `merge/` and
            `strip/` what a shared file gains and loses, `run/` what each command compares. `run/expo-languages/`
            finds the recorded languages an Expo project's own app.config.ts lacks, which `sync` prints and never
            writes; `expoConfigWriter` spells them for a new one, both through assemble's `localizationUtils.ts`.
apply/      writes the changes, then the steps: install, fix and git init.
```

None has a barrel, since each is read by file; `meta.test.ts` lists them in `BARRELLESS`.

The compose engine is no ring: it is the private `packages/compose`, run by the gate's `compose` step, and nothing
in `src/` imports it.

- **Membership is the world a module reaches**, readable off its imports: `node:fs` means `disk/`,
  `node:child_process` means `spawns/`, `node:process` means `terminal/`. Nothing else may reach a world, so the
  inner rings stay pure. Caught by `no-restricted-imports` (`@linteljs/workspace/create-worlds`).
- **The inner three point one way**: `answers/` to `utils/` to `config/`. That is why the answer unions and
  `Answers` live in `config/types.ts`, over the unions generated into `config/vocabulary.ts`.
  `answers/registry.test.ts` holds `Answers` to one field per question.

## One shape for every ring

- A subject is a kebab-case directory holding one entry named for it in camelCase, its suite, a
  `constants.ts` for a table it alone reads and a `utils/` for helpers only it reads.
- The entry takes the singular of what names the kind: the ring where it has one kind
  (`spawns/node/nodeSpawn.ts`), the group where a group changes it (`assemble/read/layer/layerReader.ts`,
  `verify/check/missing-file/missingFileCheck.ts`), and nothing where a ring has no one kind
  (`terminal/host/host.ts`).
- Every ring but `config/`, `utils/` and the `BARRELLESS` ones has an `index.ts` barrel and outer rings import
  it, never a file inside. `config/` and `utils/` have none by design, and are imported by file.
  `src/meta.test.ts` fails an export nothing outside the ring takes, and carries one row per ring.
- A helper sits at the level of its readers: `<subject>/utils/` (held private there by the suite) for one,
  the group's or ring's `utils/` for several (`spawns/utils/binaryUtils.ts`, `assemble/utils/shareUtils.ts`),
  `src/utils/` for several rings.

## `config/` and `utils/`

- `config/types.ts` is the shared vocabulary (answer unions, `Answers`, a project's config); `config/constants.ts`
  is every shared value. Data only, so no suite: a function goes to a `utils/` at its readers' level. Caught by
  `@linteljs/workspace/create-config-data`.
- `src/utils/` is the innermost code ring: `objectUtils.ts` (`isJsonObject`, `keysOf`, `isValueOf`, `parsedAs`),
  `nameUtils.ts`, `versionUtils.ts`.

## `answers/`

- The answers are `templates/common/questions.json`, generated into `src/config/vocabulary.ts`: one union per
  question `type`, `AnswerKey` over every key, and `QUESTIONS`, each question as data (kind `choice`, `multi` or
  `text`). There is no record file per answer.
- Legality lives on a value's `requires` and `excludes` in `questions.json` (a literal, or `*` for any
  answer but none), checked in one place, `unmetOf` in `recordUtils.ts`, by both the config reader and `choices/`. A
  required question the shell does not ask counts as met.
- `types.ts` holds the question shape the readers take, `OptionalKey` (the keys `Answers` may leave out) and
  `ShellOffers`; `constants.ts` holds `OPTIONAL_ANSWERS`, keyed by `OptionalKey`.
- `registry.ts` holds what derives from `QUESTIONS`: `ANSWER_KEYS` in ask order and `LinteljsConfig`.
- `answers/utils/`: `readUtils.ts` (parsed JSON read against its question, `questionOf`, `isAnswerKey`),
  `recordUtils.ts` (`unmetOf`), `configUtils.ts` (`parseLinteljsConfig`),
  `projectUtils.ts` (`workspaceConfigOf`, flat answers to the v2 shape, and `projectAnswersOf`, one project's flat
  answers), `schemaUtils.ts` (the published JSON schema, generated from `QUESTIONS`), `vocabularyUtils.ts` (writes
  `vocabulary.ts`).
