import { isEqual, isString } from 'es-toolkit';

import {
  isShare,
  type Share,
  type ShareValue,
} from '@assemble/utils/shareUtils';
import { HOOKS_DIR } from '@assemble/write/constants';

const isOurs = (hook: ShareValue): boolean => {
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

const listAt = (hooks: Share, event: string, path: string): ShareValue[] => {
  const list = Object.hasOwn(hooks, event) ? hooks[event] : [];

  if (!Array.isArray(list)) {
    throw new TypeError(`hooks.${event} in ${path} must hold a list`);
  }

  return list;
};

// Every entry an earlier run wrote is taken out, an event that held nothing else with it, and the current ones go
// once after the project's own.
export const hooksMerge = (theirs: Share, ours: Share, path: string): Share => {
  const own = Object.entries(theirs)
    .map(([event, list]) => {
      const entry: [string, ShareValue] = [event, Array.isArray(list) ? ownOf(list) : list];

      return entry;
    })
    .filter(([event, list]) => {
      return !isEqual(list, []) || isEqual(theirs[event], []);
    });
  const merged: Share = Object.fromEntries(own);

  for (const event of Object.keys(ours)) {
    merged[event] = [...listAt(merged, event, path), ...listAt(ours, event, path)];
  }

  return merged;
};
