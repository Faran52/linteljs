import { expect, it } from 'vitest';

import { type Share } from '../../utils/shareUtils';

import { type ManifestWrite, manifestWriter } from './manifestWriter';

const serializedOf = (manifest: Share): string => {
  return `${JSON.stringify(manifest, null, 2)}\n`;
};

const SHARE: Share = {
  manifest: {
    host_permissions: [],
    manifest_version: 3,
    action: { default_popup: 'index.html' },
    name: 'linteljs-project-name',
  },
  manifestByBrowser: {
    chrome: { background: { service_worker: 'src/background/background.ts' } },
    firefox: {
      background: { scripts: ['src/background/background.ts'] },
      browser_specific_settings: { gecko: { id: 'linteljs-project-name@example.com' } },
    },
  },
};

it('writes the first browser to manifest.json in the fixed key order, its piece laid over the common keys', () => {
  const writes = manifestWriter(SHARE, ['chrome']);
  const content = serializedOf({
    manifest_version: 3,
    name: 'linteljs-project-name',
    action: { default_popup: 'index.html' },
    background: { service_worker: 'src/background/background.ts' },
    host_permissions: [],
  });
  const expected = [{
    path: 'manifest.json',
    content,
  }];

  expect(writes).toEqual(expected);
});

it('writes each further browser to a manifest of its own', () => {
  const writes = manifestWriter(SHARE, ['firefox', 'chrome']);
  const paths = writes
    .map(({ path }) => {
      return path;
    });
  const firefox = serializedOf({
    manifest_version: 3,
    name: 'linteljs-project-name',
    browser_specific_settings: { gecko: { id: 'linteljs-project-name@example.com' } },
    action: { default_popup: 'index.html' },
    background: { scripts: ['src/background/background.ts'] },
    host_permissions: [],
  });
  const [primary] = writes;

  expect(paths).toEqual(['manifest.json', 'manifest.chrome.json']);
  expect(primary?.content).toBe(firefox);
});

it('writes the common keys alone for a browser with no piece', () => {
  const writes = manifestWriter({ manifest: { name: 'demo' } }, ['edge']);
  const expected = [{
    path: 'manifest.json',
    content: serializedOf({ name: 'demo' }),
  }];

  expect(writes).toEqual(expected);
});

it('throws naming a key the written order has no place for', () => {
  const writing = (): ManifestWrite[] => {
    return manifestWriter({ manifest: { name: 'demo', options_page: 'options.html' } }, ['chrome']);
  };

  expect(writing).toThrow('manifest key options_page has no place in the written order');
});
