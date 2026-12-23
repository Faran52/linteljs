import { difference } from 'es-toolkit';

import { CONDITIONS } from '../constants';

import { picksOf, type RuleProject } from './ruleGroupUtils';

interface Run {
  condition: string;
  fenced: boolean;
  lines: string[];
}

const WHEN = / <!-- when ([\w\-]+) -->$/u;

const holds = (condition: string, { answers }: RuleProject): boolean => {
  const known = CONDITIONS.get(condition);

  if (known === undefined) {
    throw new Error(`Unknown rule condition: ${condition}`);
  }

  const {
    key,
    values,
    except,
  } = known;
  const picks = picksOf(answers, key);
  const isExcepted = except !== undefined && except.target === answers.target;
  const counted = isExcepted ? difference(values, except.values) : values;

  return counted
    .some((value) => {
      return picks.includes(value);
    });
};

// A shared copy keeps a run that some of its projects hold, naming them.
const scopedOf = ({ fenced, lines }: Run, only: readonly RuleProject[]): string[] => {
  const dirs = only
    .map(({ dir }) => {
      return fenced ? dir : `\`${dir}\``;
    })
    .join(', ');

  return lines
    .map((line, position) => {
      if (fenced) {
        return position === lines.length - 1 ? `${line}  (${dirs} only)` : line;
      }

      if (position > 0) {
        return line;
      }

      return line.startsWith('- ') ? `- ${dirs} only: ${line.slice(2)}` : `${dirs} only: ${line}`;
    });
};

const piecesOf = (source: string): (string | Run)[] => {
  const pieces: (string | Run)[] = [];
  let fenced = false;

  for (const line of source.split('\n')) {
    const condition = WHEN.exec(line)?.[1];

    if (condition === undefined) {
      const isFence = line
        .trimStart()
        .startsWith('```');

      fenced = fenced !== isFence;
      pieces.push(line);

      continue;
    }

    const last = pieces.at(-1);
    const unmarked = line
      .replace(WHEN, '')
      .trimEnd();

    if (typeof last === 'object' && last.condition === condition) {
      last.lines.push(unmarked);
    }
    else {
      pieces.push({
        condition,
        fenced,
        lines: [unmarked],
      });
    }
  }

  return pieces;
};

// The source with each marked run kept, dropped or scoped by the answers of the projects it is written for.
export const forProjects = (source: string, projects: readonly RuleProject[]): string => {
  return piecesOf(source)
    .flatMap((piece) => {
      if (typeof piece === 'string') {
        return piece;
      }

      const only = projects
        .filter((project) => {
          return holds(piece.condition, project);
        });

      if (only.length === 0) {
        return [];
      }

      return only.length === projects.length ? piece.lines : scopedOf(piece, only);
    })
    .join('\n');
};
