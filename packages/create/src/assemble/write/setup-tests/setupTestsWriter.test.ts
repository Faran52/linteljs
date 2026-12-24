import {
  describe,
  expect,
  it,
} from 'vitest';

import { setupFilesOf, setupTestsWriter } from './setupTestsWriter';

const I18N = {
  file: 'setupI18n.ts',
  order: 300,
};

const MSW = {
  file: 'setupMsw.ts',
  order: 900,
};

const ROUTER = {
  file: 'setupRouter.tsx',
  order: 200,
};

describe('setupTestsWriter', () => {
  it('imports each listed file without its extension, by order', () => {
    const text = setupTestsWriter({ setupFiles: [
      MSW,
      I18N,
      ROUTER,
    ] });

    expect(text).toBe("import './setupRouter';\nimport './setupI18n';\nimport './setupMsw';\n");
  });

  it('writes an empty module for an empty list', () => {
    const text = setupTestsWriter({ setupFiles: [] });

    expect(text).toBe('export {};\n');
  });
});

describe('setupFilesOf', () => {
  it('reads an absent key as no setup files', () => {
    const setupFiles = setupFilesOf({});

    expect(setupFiles).toEqual([]);
  });

  it('fails two setup files at one order, naming both', () => {
    const tied = {
      file: 'setupMocks.ts',
      order: 300,
    };

    expect(() => {
      return setupFilesOf({ setupFiles: [I18N, tied] });
    }).toThrow('setup files setupI18n.ts and setupMocks.ts share order 300');
  });

  it('fails an entry without an integer order', () => {
    const unordered = {
      file: 'setupI18n.ts',
      order: 1.5,
    };

    expect(() => {
      return setupFilesOf({ setupFiles: [unordered] });
    }).toThrow('setup file {"file":"setupI18n.ts","order":1.5} needs a file and an integer order');
  });

  it('fails an entry without a file', () => {
    expect(() => {
      return setupFilesOf({ setupFiles: [{ order: 300 }] });
    }).toThrow('setup file {"order":300} needs a file and an integer order');
  });

  it('fails an entry that is not an object', () => {
    expect(() => {
      return setupFilesOf({ setupFiles: ['setupI18n.ts'] });
    }).toThrow('setup file "setupI18n.ts" needs a file and an integer order');
  });

  it('fails a setupFiles value that is not a list', () => {
    expect(() => {
      return setupFilesOf({ setupFiles: 'setupI18n.ts' });
    }).toThrow('share key setupFiles must be a list');
  });
});
