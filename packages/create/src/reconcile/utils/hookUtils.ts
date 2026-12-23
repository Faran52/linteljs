import {
  isEmptyObject,
  isEqual,
  isString,
  omit,
} from 'es-toolkit';

import {
  isShare,
  type Share,
  type ShareValue,
} from '@assemble/utils/shareUtils';
import { HOOKS_DIR } from '@assemble/write/constants';

import { listAt, objectAt } from './jsonUtils';

// Known by the script it runs, which sits in our plugin.
export const isOurs = (hook: ShareValue | undefined): boolean => {
  if (!isShare(hook)) {
    return false;
  }

  const { command } = hook;

  return isString(command) && command.includes(`${HOOKS_DIR}/`);
};

// Cursor lists commands; Gemini CLI groups them under a matcher, where the project may have added its own beside ours.
// A group that held ours alone is left with no hook, and goes.
const ownOf = (list: readonly ShareValue[]): ShareValue[] => {
  const own: ShareValue[] = [];

  for (const entry of list) {
    const commands = isShare(entry) ? entry['hooks'] : undefined;

    if (isShare(entry) && Array.isArray(commands) && commands.some(isOurs)) {
      const hooks = ownOf(commands);

      if (hooks.length > 0) {
        own.push({
          ...entry,
          hooks,
        });
      }
    }
    else if (!isOurs(entry)) {
      own.push(entry);
    }
  }

  return own;
};

// An event that held our entries alone goes with them; one the project left empty stays.
const ownHooksOf = (theirs: Share): Share => {
  const own = Object.entries(theirs)
    .map(([event, list]) => {
      const entry: [string, ShareValue] = [event, Array.isArray(list) ? ownOf(list) : list];

      return entry;
    })
    .filter(([event, list]) => {
      return !isEqual(list, []) || isEqual(theirs[event], []);
    });

  return Object.fromEntries(own);
};

// Every entry an earlier run wrote is taken out, and the current ones go once after the project's own.
export const hooksMerge = (theirs: Share, ours: Share, path: string): Share => {
  const merged = ownHooksOf(theirs);

  for (const event of Object.keys(ours)) {
    merged[event] = [...listAt(merged, event, path), ...listAt(ours, event, path)];
  }

  return merged;
};

// The settings without our hooks, and without `hooks` where it held nothing else.
export const hooksStrip = (settings: Share, path: string): Share => {
  const theirs = objectAt(settings, 'hooks', path);
  const own = ownHooksOf(theirs);

  if (isEqual(own, theirs)) {
    return settings;
  }

  const stripped: Share = isEmptyObject(own)
    ? omit(settings, ['hooks'])
    : {
        ...settings,
        hooks: own,
      };

  return stripped;
};
