import { extname } from 'node:path';

import { isString } from 'es-toolkit';

import {
  isInteger,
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

  if (!isString(file) || !isInteger(order)) {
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

// Bare imports, which the import sorting leaves in this order. A mock is imported from its own setup file.
export const setupTestsWriter = (share: Share): string => {
  const setupFiles = setupFilesOf(share);

  if (setupFiles.length === 0) {
    return 'export {};\n';
  }

  const lines = setupFiles
    .map(({ file }) => {
      const specifier = file.slice(0, file.length - extname(file).length);

      return `import './${specifier}';`;
    });

  return `${lines.join('\n')}\n`;
};
