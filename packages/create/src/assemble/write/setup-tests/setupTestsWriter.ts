import { isString } from 'es-toolkit';

import {
  isShare,
  type Share,
  type ShareValue,
} from '../../utils/shareUtils';

interface SetupFile {
  file: string;
  order: number;
}

const setupFileOf = (value: ShareValue): SetupFile => {
  const entry = isShare(value) ? value : {};
  const {
    file,
    order,
  } = entry;

  if (!isString(file) || typeof order !== 'number' || !Number.isInteger(order)) {
    throw new Error(`setup file ${JSON.stringify(value)} needs a file and an integer order`);
  }

  const setupFile: SetupFile = {
    file,
    order,
  };

  return setupFile;
};

// Two setup files at one order would run in no defined order.
export const setupFilesOf = (share: Share): SetupFile[] => {
  const { setupFiles: value } = share;

  if (value === undefined) {
    return [];
  }

  if (!Array.isArray(value)) {
    throw new TypeError('share key setupFiles must be a list');
  }

  const setupFiles = value
    .map(setupFileOf)
    .toSorted((left, right) => {
      return left.order - right.order;
    });

  setupFiles
    .forEach((setupFile, index) => {
      const previous = setupFiles[index - 1];

      if (previous?.order === setupFile.order) {
        throw new Error(`setup files ${previous.file} and ${setupFile.file} share order ${String(setupFile.order)}`);
      }
    });

  return setupFiles;
};

// A re-export runs each setup file for its side effects and passes on what it exports, such as a navigation mock.
export const setupTestsWriter = (share: Share): string => {
  const setupFiles = setupFilesOf(share);

  if (setupFiles.length === 0) {
    return 'export {};\n';
  }

  const lines = setupFiles
    .map(({ file }) => {
      const specifier = file.replace(/\.tsx?$/u, '');

      return `export * from './${specifier}';`;
    });

  return `${lines.join('\n')}\n`;
};
