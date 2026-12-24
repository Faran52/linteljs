import { posix } from 'node:path';

import { isString } from 'es-toolkit';

import { isShare, type Share } from '@assemble/utils/shareUtils';

import { GATE_SCRIPT } from '../../standard/constants';
import {
  BUILD_FLAG,
  BUILD_VALUE,
  BUILDS_REFERENCES,
  CHANGES_FOLDER,
  CLEANS,
  COMMAND_SEPARATOR,
  PLAIN_BUILD,
  PLAIN_PATH,
  QUOTED_WHOLE,
  ROOT_PROJECTS,
  TOOLING_TSCONFIG,
} from '../constants';

export interface BuildScripts {
  // The scripts that change, as they would read.
  readonly rewritten: Readonly<Record<string, string>>;
  // Those left as they are that may build the root config, and what it now references.
  readonly left: readonly string[];
}

interface Rewrite {
  readonly text: string;
  readonly isLeft: boolean;
}

// What the root references of the project's own, as a command names it.
const projectsOf = ({ references }: Share): string[] => {
  const listed = Array.isArray(references) ? references : [];

  return listed
    .map((reference) => {
      return isShare(reference) ? reference['path'] : undefined;
    })
    .filter(isString)
    .map((path) => {
      return posix.normalize(path);
    })
    .filter((path) => {
      return path !== TOOLING_TSCONFIG;
    });
};

const isRootProject = (path: string): boolean => {
  const project = posix.normalize(path);

  return ROOT_PROJECTS.includes(project);
};

const commandRewrite = (command: string, projects: readonly string[]): Rewrite => {
  const { head, rest = '' } = PLAIN_BUILD.exec(command)?.groups ?? {};
  const named = rest
    .replaceAll(BUILD_VALUE, '')
    .split(/\s+/u)
    .filter((word) => {
      return word !== '' && !BUILD_FLAG.test(word);
    });
  const isNamed = projects.length > 0 && projects
    .every((path) => {
      return PLAIN_PATH.test(path);
    });

  if (head !== undefined && named.length === 0 && isNamed) {
    const rewrite: Rewrite = {
      text: `${head} ${projects.join(' ')}${rest}`,
      isLeft: false,
    };

    return rewrite;
  }

  const isElsewhere = named.length > 0 && named
    .every((path) => {
      return PLAIN_PATH.test(path) && !isRootProject(path);
    });
  const kept: Rewrite = {
    text: command,
    isLeft: !isElsewhere,
  };

  return kept;
};

const scriptRewrite = (script: string, projects: readonly string[]): Rewrite => {
  const parts = script.split(COMMAND_SEPARATOR);
  const isWhole = parts
    .every((part) => {
      return QUOTED_WHOLE.test(part);
    });
  const rewrites = parts
    .map((part, index): Rewrite => {
      const isBuild = BUILDS_REFERENCES.test(part) && !CLEANS.test(part);
      const isMoved = parts
        .slice(0, index)
        .some((earlier) => {
          return CHANGES_FOLDER.test(earlier);
        });
      const isRead = isBuild && isWhole && !isMoved;
      const kept: Rewrite = {
        text: part,
        isLeft: isBuild,
      };

      return isRead ? commandRewrite(part, projects) : kept;
    });
  const text = rewrites
    .map((rewrite) => {
      return rewrite.text;
    })
    .join('');
  const rewrite: Rewrite = {
    text,
    isLeft: rewrites
      .some(({ isLeft }) => {
        return isLeft;
      }),
  };

  return rewrite;
};

// A bare `tsc -b` builds what the root references, so each names what that was before ours joined it. The gate's
// scripts check every config.
export const buildScriptsOf = (scripts: Readonly<Record<string, string>>, root: Share): BuildScripts => {
  const projects = projectsOf(root);
  const rewrites = Object.entries(scripts)
    .filter(([name]) => {
      return !GATE_SCRIPT.test(name);
    })
    .map(([name, script]) => {
      const rewrite = {
        name,
        ...scriptRewrite(script, projects),
      };

      return rewrite;
    });
  const changed = rewrites
    .filter(({ name, text }) => {
      return text !== scripts[name];
    })
    .map(({ name, text }) => {
      const entry: [string, string] = [name, text];

      return entry;
    });
  const left = rewrites
    .filter(({ isLeft }) => {
      return isLeft;
    })
    .map(({ name }) => {
      return name;
    });
  const built: BuildScripts = {
    rewritten: Object.fromEntries(changed),
    left,
  };

  return built;
};
