import {
  describe,
  expect,
  it,
} from 'vitest';

import { claudeSettingsMerge } from './claudeSettingsMerge';

const PATH = '.claude/settings.json';

const textOf = (settings: object): string => {
  return `${JSON.stringify(settings, null, 2)}\n`;
};

const SETTINGS = {
  includeCoAuthoredBy: false,
  statusLine: { command: 'ours' },
  enabledPlugins: { 'linteljs@linteljs': true },
  extraKnownMarketplaces: { linteljs: { source: 'ours' } },
};

const TREE = textOf(SETTINGS);

describe('claudeSettingsMerge', () => {
  it('keeps every setting of the project and adds ours after them', () => {
    const world = textOf({
      permissions: { allow: ['Bash(ls)'] },
      env: { A: '1' },
      hooks: { Stop: [] },
      enabledPlugins: { 'own@own': true },
      extraKnownMarketplaces: { own: { source: 'own' } },
    });
    const merged = claudeSettingsMerge(world, TREE, PATH);
    const expected = textOf({
      permissions: { allow: ['Bash(ls)'] },
      env: { A: '1' },
      hooks: { Stop: [] },
      enabledPlugins: {
        'own@own': true,
        'linteljs@linteljs': true,
      },
      extraKnownMarketplaces: {
        own: { source: 'own' },
        linteljs: { source: 'ours' },
      },
      includeCoAuthoredBy: false,
      statusLine: { command: 'ours' },
    });

    expect(merged).toBe(expected);
  });

  it('keeps the answers of the project, and takes our marketplace from the Tree', () => {
    const own = {
      includeCoAuthoredBy: true,
      statusLine: { command: 'own' },
      enabledPlugins: { 'linteljs@linteljs': false },
    };
    const world = textOf({
      ...own,
      extraKnownMarketplaces: { linteljs: { source: 'old' } },
    });
    const merged = claudeSettingsMerge(world, TREE, PATH);
    const expected = textOf({
      ...own,
      extraKnownMarketplaces: { linteljs: { source: 'ours' } },
    });

    expect(merged).toBe(expected);
  });

  it('takes out a hook of ours, which the plugin carries, and keeps one of the project', () => {
    const own = { command: 'own' };
    const old = { command: 'node plugins/linteljs/hooks/oldHook.ts' };
    const world = textOf({
      ...SETTINGS,
      hooks: { Stop: [{ hooks: [old, own] }], PreToolUse: [{ hooks: [old] }] },
    });
    const merged = claudeSettingsMerge(world, TREE, PATH);
    const expected = textOf({
      ...SETTINGS,
      hooks: { Stop: [{ hooks: [own] }] },
    });

    expect(merged).toBe(expected);
  });

  it('keeps the bytes of a file that holds ours already', () => {
    const world = JSON.stringify(JSON.parse(TREE));
    const merged = claudeSettingsMerge(world, TREE, PATH);

    expect(merged).toBe(world);
  });

  it.each([
    'enabledPlugins',
    'extraKnownMarketplaces',
  ])('refuses %s that hold no object', (key) => {
    const world = textOf({ [key]: [] });

    expect(() => {
      return claudeSettingsMerge(world, TREE, PATH);
    }).toThrow(new TypeError(`${key} in .claude/settings.json must hold an object`));
  });
});
