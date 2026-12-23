import {
  describe,
  expect,
  it,
} from 'vitest';

import { claudeSettingsStrip } from './claudeSettingsStrip';

const PATH = '.claude/settings.json';

const COMMAND = 'node "${CLAUDE_PROJECT_DIR}/plugins/linteljs/hooks/mainStatusLineHook.ts"';

const OURS = {
  includeCoAuthoredBy: false,
  statusLine: {
    command: COMMAND,
    refreshInterval: 5,
  },
  subagentStatusLine: { command: COMMAND },
  enabledPlugins: { 'linteljs@linteljs': true },
  extraKnownMarketplaces: { linteljs: { source: 'ours' } },
};

const textOf = (settings: object): string => {
  return `${JSON.stringify(settings, null, 2)}\n`;
};

describe('claudeSettingsStrip', () => {
  it('answers null for a file that holds ours alone', () => {
    const world = textOf(OURS);
    const stripped = claudeSettingsStrip(world, PATH);

    expect(stripped).toBeNull();
  });

  it('answers null where the project had taken out part of ours', () => {
    const world = textOf({ enabledPlugins: OURS.enabledPlugins });
    const stripped = claudeSettingsStrip(world, PATH);

    expect(stripped).toBeNull();
  });

  it('keeps every entry of the project, in place, and what carries no name of ours', () => {
    const world = textOf({
      permissions: { allow: ['Bash(ls)'] },
      ...OURS,
      enabledPlugins: {
        'own@own': true,
        'linteljs@linteljs': false,
      },
      extraKnownMarketplaces: {
        linteljs: { source: 'ours' },
        own: { source: 'own' },
      },
      hooks: { Stop: [{ hooks: [{ command: COMMAND }, { command: 'own' }] }] },
    });
    const stripped = claudeSettingsStrip(world, PATH);
    const expected = textOf({
      permissions: { allow: ['Bash(ls)'] },
      includeCoAuthoredBy: false,
      enabledPlugins: { 'own@own': true },
      extraKnownMarketplaces: { own: { source: 'own' } },
      hooks: { Stop: [{ hooks: [{ command: 'own' }] }] },
    });

    expect(stripped).toBe(expected);
  });

  it.each([
    'statusLine',
    'subagentStatusLine',
  ])('keeps a %s of the project', (key) => {
    const own = { [key]: { command: 'own' } };
    const world = textOf({
      ...OURS,
      ...own,
    });
    const stripped = claudeSettingsStrip(world, PATH);
    const expected = textOf({
      includeCoAuthoredBy: false,
      ...own,
    });

    expect(stripped).toBe(expected);
  });

  it('keeps a file whose includeCoAuthoredBy the project changed', () => {
    const world = textOf({
      ...OURS,
      includeCoAuthoredBy: true,
    });
    const stripped = claudeSettingsStrip(world, PATH);
    const expected = textOf({ includeCoAuthoredBy: true });

    expect(stripped).toBe(expected);
  });

  it.each([
    '{"includeCoAuthoredBy":false}',
    '{"enabledPlugins":{},"extraKnownMarketplaces":{}}',
    '{}',
  ])('keeps the bytes of %s, which holds none of ours', (world) => {
    const stripped = claudeSettingsStrip(world, PATH);

    expect(stripped).toBe(world);
  });
});
