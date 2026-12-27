import { type PackageManager } from '@config/types';
import { type Agent } from '@config/vocabulary';

// What a dependency's binary runs through.
export const EXEC_PREFIX: Record<PackageManager, string> = {
  pnpm: 'pnpm exec',
  npm: 'npx',
  yarn: 'yarn',
  bun: 'bunx',
};

// A script of one project, run from the root.
export const FILTERED: Record<PackageManager, string> = {
  pnpm: 'pnpm --filter {name} {script}',
  npm: 'npm run {script} -w {name}',
  yarn: 'yarn workspace {name} {script}',
  bun: 'bun run --filter {name} {script}',
};

export const TABLE_HEAD = '| what | command |\n| --- | --- |';

// The script that serves a project while it is written, the first it has: `start` is Expo's, and Next's production
// server.
export const DEV_SCRIPTS: readonly string[] = ['dev', 'start'];

// Each row past the dev server, lint and the gate, and its script.
export const SCRIPT_ROWS: readonly (readonly [string, string])[] = [
  ['lint styles', 'lint:css'],
  ['typecheck', 'typecheck'],
  ['test', 'test'],
  ['coverage', 'test:coverage'],
  ['build', 'build'],
];

// The root's own rows past the gate, and the script each needs there.
export const ROOT_ROWS: readonly (readonly [string, string])[] = [
  ['dev servers, all at once', 'dev'],
  ['lint with fixes', 'lint:fix'],
  ['test', 'test'],
  ['build', 'build'],
];

export const ROOT_NOTE = `At the root, \`lint\` and \`typecheck\` cover the root's own files, and \`check\` runs them,
then every project's \`check\`. \`lint:fix\` covers the root's own files, then every project's. The other commands above
run in each project that has the script.`;

export const NATIVE_BUILDS = `{from}\`{run} ios\` and \`{run} android\` open the app in Expo Go.
A development build compiles the native project instead: \`{exec} expo run:ios\` or \`{exec} expo run:android\`.
Both take a placeholder identifier, \`APP_ID\` in \`app.config.ts\`: change it before publishing.

React Native builds on JDK 17, and on 24 and later the CMake configure step fails. So
\`src/config-plugins/with-gradle-daemon-jvm/\` writes \`android/gradle/gradle-daemon-jvm.properties\` on every
prebuild: Gradle runs on JDK 17 whatever \`JAVA_HOME\` names, and downloads Temurin 17 where none is installed.`;

export const E2E = `{from}\`{exec} playwright install chromium\` downloads the browser once, then
\`{run} e2e\` builds the app and runs the Playwright specs in \`e2e/\` against it. \`check\` leaves them out, since
they need that browser.`;

export const NATIVE_E2E = `Install the [Maestro CLI](https://docs.maestro.dev) and start a simulator or an emulator.
{from}\`{exec} expo run:ios --configuration Release\` or
\`{exec} expo run:android --variant release\` puts a release build on it, then
\`{run} e2e\` runs the flows in \`e2e/\`. \`check\` leaves them out, since they need a device.
They open the app by its identifier: a changed \`APP_ID\` in \`app.config.ts\` is changed in \`e2e/\` too.`;

export const LINT_CONFIG = `- \`eslint.config.ts\` calls \`linteljs\` from \`@linteljs/eslint-config\` and holds no
  rule logic of its own, so a rule fixed there reaches this project on update.`;

export const RULES = `- The rules a linter cannot enforce, such as where a file goes and how a test is written, are in
  \`{references}/\`.`;

export const SYNC_WITH_AGENTS = `- \`{sync}\` rewrites \`plugins/linteljs/\` and the agent files, then
  asks before it moves the \`@linteljs/*\` versions, adds the ESLint config's missing peers, or backs up a changed
  \`eslint.config.ts\` to \`.bak\` and writes a fresh one. \`--yes\` accepts every step.`;

export const SYNC_ALONE = `- \`{sync}\` asks before it moves the \`@linteljs/*\` versions, adds the
  ESLint config's missing peers, or backs up a changed \`eslint.config.ts\` to \`.bak\` and writes a fresh one.
  \`--yes\` accepts every step.`;

export const GIT_HOOKS = `\`{install}\` installs the git hooks.
Before a commit they run {staged}
over the staged files, and commitlint checks the message.`;

export const AGENT_HOOKS = `The hooks in \`plugins/linteljs/hooks/\` deny banned git operations (\`git stash\`,
\`git reset\`, \`--no-verify\`, \`--amend\`, \`git add -A\`), warn when ESLint runs without \`--fix\`, check each file
an agent writes for banned patterns, and deny an edit to a file whose first line marks it generated.`;

// In the order the agents question lists them; `{check}` is the gate's command.
export const AGENT_SECTIONS: Record<Agent, string> = {
  'claude-code': `### Claude Code

\`.claude/settings.json\` enables the linteljs plugin once you trust the folder. A commit is held until \`{check}\`
has passed on the work tree it would commit, run on its own or redirected to a file outside the work tree, never
piped or chained; a change only to \`.md\` files needs none. Until then the commit asks you, and you can allow that
one commit; a session with nobody to answer (\`claude -p\`) is refused. A band above the prompt shows that state. Set
\`LINTELJS_GATE_WORKTREES=off\` in the \`env\` of \`.claude/settings.json\` to let a commit in a linked git worktree
through unheld, and run the check once before the merge.`,
  'codex': `### Codex

\`.agents/plugins/marketplace.json\` lists the linteljs plugin. Codex skips its hooks until you trust them (\`/hooks\`
in Codex), and runs a cached copy, so reinstall it after a \`sync\` that changes \`plugins/linteljs/\`.`,
  'copilot': `### Copilot

Copilot reads each rule in \`.github/instructions/\`, and runs the hooks in \`.github/hooks/linteljs.json\` with
nothing to enable.`,
  'cursor': `### Cursor

Each rule file in \`.cursor/rules/\` names the rule to read. Cursor runs \`.cursor/hooks.json\` once you trust the
workspace: the git guard before a shell command and the ESLint warning after it. It gives a hook no path for an
agent's edit, so there the banned-pattern check runs on commit only, and the generated-file guard not at all.`,
  'gemini-cli': `### Gemini CLI

Gemini CLI runs the hooks in \`.gemini/settings.json\` once you trust the folder.`,
  'antigravity': `### Antigravity

Antigravity reads each rule in \`.agents/rules/\`, and runs no hooks.`,
};
