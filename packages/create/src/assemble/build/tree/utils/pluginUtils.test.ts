import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Agent } from '@config/vocabulary';

import { textOf } from '@utils/contentUtils';
import { keysOf } from '@utils/objectUtils';

import { TEMPLATES_ROOT } from '@disk';

import { PLUGIN_DIR, PLUGIN_FILES } from '../../../write/constants';
import { type RuleProject } from '../../../write/utils/ruleGroupUtils';
import { PROJECT_ROOT } from '../constants';

import { agentWritesOf } from './agentUtils';
import { isShippedFor } from './pluginUtils';

const SKILL = 'plugins/linteljs/skills/linteljs/SKILL.md';

const GUARD = 'plugins/linteljs/hooks/gitSafetyGuardHook.ts';

// What an agent finds by its place, with no path to it in the settings.
const FOUND_BY_PLACE: Record<Agent, string[]> = {
  'claude-code': ['plugins/linteljs/.claude-plugin/plugin.json', 'plugins/linteljs/hooks/hooks.json'],
  'codex': ['plugins/linteljs/.codex-plugin/plugin.json'],
  'copilot': [],
  'cursor': [],
  'gemini-cli': [],
  'antigravity': [],
};

const RULES = [
  'type-standards.md',
  'repo-structure.package.md',
  'testing.package.md',
  'testing.standard.md',
]
  .map((path) => {
    const rule = {
      path,
      text: '# Rule\n',
    };

    return rule;
  });

// Every script the agent's own settings name.
const wiredFor = (agent: Agent): string[] => {
  const project: RuleProject = {
    name: 'kit',
    dir: '.',
    answers: {
      target: 'typescript',
      agents: [agent],
    },
  };

  return agentWritesOf([project], 'pnpm', RULES, [])
    .flatMap(({ content }) => {
      const scripts = textOf(content).match(/hooks\/\w+Hook\.ts/gu) ?? [];

      return scripts
        .map((script) => {
          return posix.join(PLUGIN_DIR, script);
        });
    });
};

// The files a plugin file names: a manifest and `$.plugin.root` from the plugin's root, an import from its own folder.
const namedIn = (path: string): string[] => {
  const file = join(TEMPLATES_ROOT, PROJECT_ROOT, path);
  const text = readFileSync(file, 'utf8');
  const folder = path.endsWith('/plugin.json') ? PLUGIN_DIR : posix.dirname(path);
  const relative = text.match(/(?<=["'])\.{1,2}\/[\w./-]+\.(?:json|tsx?)(?=["'])/gu) ?? [];
  const rooted = text.match(/(?<=\$\{\$\.plugin\.root\}\/)[\w./-]+/gu) ?? [];
  const beside = relative
    .map((name) => {
      return posix.join(folder, name);
    });
  const fromRoot = rooted
    .map((name) => {
      return posix.join(PLUGIN_DIR, name);
    });

  const named = [...beside, ...fromRoot];

  return named;
};

// `codexHooks.json` is generated, not a template.
const neededFrom = (entries: readonly string[]): Set<string> => {
  const needed = new Set<string>(entries);

  for (const path of needed) {
    for (const name of namedIn(path)) {
      if (!name.endsWith('/codexHooks.json')) {
        needed.add(name);
      }
    }
  }

  return needed;
};

describe('PLUGIN_FILES', () => {
  const agents = keysOf(PLUGIN_FILES);

  it.each(agents)('holds for %s what its wiring reaches, and no more', (agent) => {
    const wired = wiredFor(agent);
    const needed = neededFrom([
      SKILL,
      ...FOUND_BY_PLACE[agent],
      ...wired,
    ]);
    const shipped = new Set(PLUGIN_FILES[agent]);

    expect(shipped).toStrictEqual(needed);
  });
});

describe('isShippedFor', () => {
  it.each([
    [
      'scripts/checkBannedPatterns.ts',
      [],
      true,
    ],
    [
      SKILL,
      [],
      false,
    ],
    [
      SKILL,
      ['antigravity'],
      true,
    ],
    [
      GUARD,
      ['antigravity'],
      false,
    ],
    [
      GUARD,
      ['antigravity', 'cursor'],
      true,
    ],
    [
      'plugins/linteljs/hooks/commitGateHook.ts',
      ['claude-code', 'codex'],
      false,
    ],
  ])('ships %s for %j: %s', (path, agents, expected) => {
    const shipped = isShippedFor(path, agents);

    expect(shipped).toBe(expected);
  });
});
