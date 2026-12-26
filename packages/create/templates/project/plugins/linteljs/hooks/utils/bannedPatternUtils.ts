import type { EditInput, HookSystem } from './hostUtils.ts';

const CHECKED = /\.(?:ts|tsx|mts|cts|vue|svelte|astro)$/u;
const CHECKER = ['scripts', 'checkBannedPatterns.ts'];

// The payload's `cwd` need not be the project root, so the checker is searched for upwards.
// One candidate per path segment bounds the walk, which ends at the root.
const checkerAbove = async (system: HookSystem, start: string): Promise<string | undefined> => {
  let directory = start;
  const candidates = start
    .split(system.sep)
    .map(() => {
      const candidate = system.join(directory, ...CHECKER);
      directory = system.dirname(directory);

      return candidate;
    });

  for (const candidate of candidates) {
    const found = await system.exists(candidate);

    if (found) {
      return candidate;
    }
  }

  return undefined;
};

// `resolve` reads an empty `projectDir` as the cwd itself.
const findChecker = async (
  system: HookSystem,
  cwd: string,
  projectDir: string | undefined,
): Promise<string | undefined> => {
  const root = system.resolve(cwd, projectDir ?? cwd);
  const atRoot = await checkerAbove(system, root);

  return atRoot ?? await checkerAbove(system, cwd);
};

// `projectDir` is the host's `CLAUDE_PROJECT_DIR`, searched before the payload's `cwd`.
export const bannedPatternReason = async (
  system: HookSystem,
  input: EditInput,
  projectDir: string | undefined,
): Promise<string | undefined> => {
  const cwd = system.resolve(input.cwd);
  const resolved = input.paths
    .map((path) => {
      return system.resolve(cwd, path);
    });
  const files = new Set(resolved);

  for (const file of files) {
    if (!CHECKED.test(file)) {
      continue;
    }

    const written = await system.exists(file);

    if (!written) {
      continue;
    }

    // No checker anywhere above is a project with no floor to enforce, which is not a violation to report.
    const checker = await findChecker(system, cwd, projectDir);

    if (checker === undefined) {
      return undefined;
    }

    const result = await system.node(checker, [file]);

    if (result.status !== 0) {
      const findings = result.output.trim();
      return `${file} now holds a banned pattern, so the edit was blocked. Build the real type instead of casting `
        + `or suppressing, then write the file again.\n${findings}`;
    }
  }

  return undefined;
};
