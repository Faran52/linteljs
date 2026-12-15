import { type Share, shareOf } from '../../utils/shareUtils';

// The fold already joins each folder's lists and paths in folder order.
export const tsconfigWriter = (share: Share): string => {
  const tsconfig = shareOf(share, 'tsconfig');

  return `${JSON.stringify(tsconfig, null, 2)}\n`;
};
