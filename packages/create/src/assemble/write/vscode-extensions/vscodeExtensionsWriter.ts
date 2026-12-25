import { uniq } from 'es-toolkit';

import { type Share, stringsOf } from '../../utils/shareUtils';
import { jsonFileOf } from '../utils/jsonFileUtils';

import { EXTENSIONS, EXTENSIONS_PATH } from './constants';

// One file at the root recommends what every project there needs.
export const vscodeExtensionsWriter = (shares: readonly Share[]): string => {
  const installed = shares
    .flatMap((share) => {
      const names = [...stringsOf(share, 'dependencies'), ...stringsOf(share, 'devDependencies')];

      return names;
    });
  const listed = Object.entries(EXTENSIONS)
    .filter(([name]) => {
      return installed.includes(name);
    })
    .map(([, extension]) => {
      return extension;
    });
  const { content } = jsonFileOf(EXTENSIONS_PATH, { recommendations: uniq(listed) });

  return content;
};
