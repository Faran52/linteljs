import { mergeWith, uniq } from 'es-toolkit';

import {
  isShare,
  type Share,
  type ShareValue,
} from '@assemble/utils/shareUtils';

type Settle = (theirs: ShareValue | undefined, ours: ShareValue) => ShareValue | undefined;

// Of `workspaces`, a list of globs or Bun's object that holds the list: the list in the object's shape beside one.
const shapedLike = <T extends ShareValue | undefined>(value: T, other: ShareValue | undefined): T | Share => {
  if (!Array.isArray(value) || !isShare(other)) {
    return value;
  }

  const shaped: Share = { packages: value };

  return shaped;
};

// Lists and objects join at every depth, the project's items first; `settle` answers for any other pair.
export const unionOf = (theirs: ShareValue | undefined, ours: ShareValue, settle: Settle): ShareValue => {
  const current = shapedLike(theirs, ours);
  const target = { union: structuredClone(current) };
  const source = { union: shapedLike(ours, theirs) };
  const { union } = mergeWith(target, source, (held: ShareValue | undefined, item: ShareValue) => {
    if (Array.isArray(held) && Array.isArray(item)) {
      return uniq([...held, ...item]);
    }

    return isShare(held) && isShare(item) ? undefined : settle(held, item);
  });

  return union;
};
