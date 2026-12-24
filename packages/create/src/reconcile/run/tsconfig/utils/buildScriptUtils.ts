import { posix } from 'node:path';

import { isString } from 'es-toolkit';

import { isShare, type Share } from '@assemble/utils/shareUtils';

import { GATE_SCRIPT } from '../../standard/constants';
import {
  BUILD_FLAG,
  BUILD_VALUE,
  BUILDS_REFERENCES,
  CLEANS,
  PLAIN_BUILD,
  PLAIN_PATH,
  ROOT_PROJECTS,
  TOOLING_TSCONFIG,
  WIDER_GATES,
} from '../constants';

import {
  type Rewrite,
  scriptRewrite,
  unchangedOf,
} from './commandUtils';
import { gateCallRewrite } from './gateCallUtils';

export interface GateCall {
  readonly name: string;
  readonly gate: string;
  // What takes the place of the call.
  readonly command: string;
}

export interface BuildScripts {
  // The scripts that change, as they would read.
  readonly rewritten: Readonly<Record<string, string>>;
  // Those left as they are that may build the root config, and what it now references.
  readonly left: readonly string[];
  // Those that still run a script of the gate, which is ours now.
  readonly calls: readonly GateCall[];
}

interface Inlined {
  readonly text: string;
  // The gate's scripts it still runs.
  readonly calls: readonly string[];
}

// What the root references of the project's own, as a command names it.
export const projectsOf = ({ references }: Share): string[] => {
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

const buildRewrite = (script: string, projects: readonly string[] | null): Rewrite => {
  if (projects === null) {
    return unchangedOf(script);
  }

  const isBuild = (command: string): boolean => {
    return BUILDS_REFERENCES.test(command) && !CLEANS.test(command);
  };

  return scriptRewrite(script, isBuild, (command) => {
    return commandRewrite(command, projects);
  });
};

const inlinedOf = (script: string, gates: readonly string[], scripts: Readonly<Record<string, string>>): Inlined => {
  let text = script;
  const calls: string[] = [];

  for (const gate of gates) {
    const rewrite = gateCallRewrite(text, gate, scripts);

    text = rewrite.text;

    if (rewrite.isLeft) {
      calls.push(gate);
    }
  }

  const inlined: Inlined = {
    text,
    calls,
  };

  return inlined;
};

/**
 * A bare `tsc -b` builds what the root references, so each names what that was before ours joined it, and a script that
 * runs the project's `typecheck` or `check` takes its text, since ours has the name. The gate's scripts check it all.
 * `projects` is null where no `tsc -b` changes, and `ours` empty where the project has our scripts already.
 */
export const buildScriptsOf = (
  scripts: Readonly<Record<string, string>>,
  projects: readonly string[] | null,
  ours: Readonly<Record<string, string>>,
): BuildScripts => {
  const wider = [...WIDER_GATES.keys()]
    .filter((gate) => {
      const { [gate]: own = '' } = scripts;

      return ours[gate] !== undefined && (own !== ours[gate] || buildRewrite(own, projects).text !== own);
    });
  const rewrites = Object.entries(scripts)
    .filter(([name]) => {
      return !GATE_SCRIPT.test(name);
    })
    .map(([name, script]) => {
      const gates = wider
        .filter((gate) => {
          return WIDER_GATES
            .get(gate)
            ?.test(name);
        });
      const inlined = inlinedOf(script, gates, scripts);
      const { text, isLeft } = buildRewrite(inlined.text, projects);
      const calls = inlined.calls
        .map((gate) => {
          const { [gate]: own = '' } = scripts;
          const { text: command } = buildRewrite(own, projects);
          const call: GateCall = {
            name,
            gate,
            command,
          };

          return call;
        });
      const rewrite = {
        name,
        text,
        isLeft,
        calls,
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
  const built: BuildScripts = {
    rewritten: Object.fromEntries(changed),
    left: rewrites
      .filter(({ isLeft }) => {
        return isLeft;
      })
      .map(({ name }) => {
        return name;
      }),
    calls: rewrites
      .flatMap(({ calls }) => {
        return calls;
      }),
  };

  return built;
};
