import { type Share, stringsOf } from '../../utils/shareUtils';

// The fold already appends each folder's lines in folder order without repeats.
export const gitignoreWriter = (share: Share): string => {
  const lines = stringsOf(share, 'gitignore');

  return `${lines.join('\n')}\n`;
};
