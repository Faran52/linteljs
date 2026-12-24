import {
  isString,
  mapValues,
  union,
} from 'es-toolkit';

import { type Share, type ShareValue } from '@assemble/utils/shareUtils';

import {
  GATE_SCRIPT,
  HUSKY_INSTALL,
  INSTALL_SCRIPTS,
} from '../constants';

const JOIN = ' && ';

const RUN = /^node --run (?<script>\S+)$/u;

const commandsIn = (script: string): string[] => {
  return script.split(JOIN);
};

export const entriesWhere = (share: Share, isKept: (name: string, value: ShareValue) => boolean): Share => {
  const kept = Object.entries(share)
    .filter(([name, value]) => {
      return isKept(name, value);
    });

  return Object.fromEntries(kept);
};

export const commandsOf = (scripts: Share): string[] => {
  return Object.values(scripts)
    .filter(isString);
};

// Without the commands that read a file nobody has, and the runs of a script that leaves empty.
export const runnableOf = (scripts: Share, missing: readonly string[]): Share => {
  const isStranded = (command: string): boolean => {
    const folders = command
      .split(' ')
      .filter((word) => {
        return word.startsWith('./');
      });

    return missing
      .some((path) => {
        return folders
          .some((folder) => {
            return `./${path}/`.startsWith(`${folder}/`);
          });
      });
  };

  const isRunnable = (command: string): boolean => {
    const script = RUN.exec(command)?.groups?.['script'];
    const isDefined = script === undefined || Object.hasOwn(scripts, script);

    return isDefined && !isStranded(command);
  };

  const pruned = mapValues(scripts, (script): ShareValue => {
    if (!isString(script)) {
      return script;
    }

    const commands = commandsIn(script)
      .filter(isRunnable);

    return commands.join(JOIN);
  });
  const kept = entriesWhere(pruned, (_name, script) => {
    return script !== '';
  });
  const isSettled = Object.keys(kept).length === Object.keys(scripts).length;

  return isSettled ? kept : runnableOf(kept, missing);
};

const settledScript = (name: string, theirs: string, ours: string): string => {
  if (INSTALL_SCRIPTS.includes(name)) {
    const joined = union(commandsIn(ours), commandsIn(theirs));

    return joined.join(JOIN);
  }

  return GATE_SCRIPT.test(name) ? ours : theirs;
};

// Without the project's `husky install`, which the bare `husky` of ours replaces.
export const withoutHuskyInstall = (own: Share): Share => {
  const stripped = mapValues(own, (script, name): ShareValue => {
    if (!isString(script) || !INSTALL_SCRIPTS.includes(name)) {
      return script;
    }

    const commands = commandsIn(script)
      .filter((command) => {
        return !HUSKY_INSTALL.test(command);
      });

    return commands.join(JOIN);
  });

  return entriesWhere(stripped, (name, script) => {
    return script === own[name] || script !== '';
  });
};

// The project's own, but for the gate's; one of ours that repeats a command the project replaced is left out.
export const scriptsOver = (own: Share, ours: Share): Share => {
  const settled = mapValues(ours, (script, name) => {
    const theirs = own[name];

    return isString(theirs) && isString(script) ? settledScript(name, theirs, script) : script;
  });
  const replaced = Object.keys(ours)
    .filter((name) => {
      return settled[name] !== ours[name];
    })
    .map((name) => {
      return ours[name];
    });

  return entriesWhere(settled, (name, script) => {
    return Object.hasOwn(own, name) || !replaced.includes(script);
  });
};
