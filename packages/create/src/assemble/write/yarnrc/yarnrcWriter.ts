import { isString, uniq } from 'es-toolkit';

import { rankOf } from '@utils/versionUtils';

import { type Share, stringsOf } from '../../utils/shareUtils';

import {
  AGE_GATE,
  AGE_GATE_FLOOR,
  HEAD,
  PEER_EXTENSIONS,
} from './constants';

const installedBy = (share: Share): string[] => {
  const installed = [...stringsOf(share, 'dependencies'), ...stringsOf(share, 'devDependencies')];

  return installed;
};

// One file at the root serves the root and every project, so it carries each one's extensions.
export const yarnrcWriter = (shares: readonly Share[], version: string): string => {
  const peerExtensions = shares
    .flatMap(installedBy)
    .map((name) => {
      return PEER_EXTENSIONS[name];
    })
    .filter(isString);
  const blocks = uniq(peerExtensions).join('');
  const ageGate = rankOf(version) >= rankOf(AGE_GATE_FLOOR) ? AGE_GATE : '';

  return `${HEAD}${ageGate}packageExtensions:\n${blocks}`;
};
