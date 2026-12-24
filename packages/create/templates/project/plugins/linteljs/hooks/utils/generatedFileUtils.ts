// linteljs writes no marker of its own; these are the ones code generators put on a first line.
import {
  attempt,
  type EditInput,
  type HookSystem,
} from './hostUtils.ts';

const MARKER = /@generated|\bdo not edit\b|\bauto-?generated\b|\bautomatically generated\b|\bcode generated\b/iu;

// Long enough to quote the generator a first line names, short enough for one line of a reason.
const QUOTED_LENGTH = 120;

// A file that does not exist yet is not generated.
const markedFirstLine = async (system: HookSystem, path: string): Promise<string | undefined> => {
  const text = await attempt(() => {
    return system.readText(path);
  });

  return text
    ?.split(/\r?\n/u, 1)
    .find((line) => {
      return MARKER.test(line);
    });
};

export const generatedFileReason = async (system: HookSystem, edit: EditInput): Promise<string | undefined> => {
  for (const path of edit.paths) {
    const first = await markedFirstLine(system, system.resolve(edit.cwd, path));

    if (first !== undefined) {
      return `\`${path}\` is generated, as its first line says: \`${first
        .trim()
        .slice(0, QUOTED_LENGTH)}\`. `
        + 'Change what it is generated from and run that generator again; an edit here is lost on its next run.';
    }
  }

  return undefined;
};
