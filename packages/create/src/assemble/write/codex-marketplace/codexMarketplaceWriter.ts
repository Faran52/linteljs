import { keysOf } from '@utils/objectUtils';

import { type JsonFile, jsonFileOf } from '../utils/jsonFileUtils';
import {
  picksOf,
  projectsWith,
  type RuleProject,
} from '../utils/ruleGroupUtils';

import {
  LINTELJS,
  POLICY,
  THIRD_PARTY,
} from './constants';

// One for the workspace, whose root holds the plugin.
export const codexMarketplaceWriter = (projects: readonly RuleProject[]): JsonFile[] => {
  const picked = projectsWith(projects, 'codex');

  if (picked.length === 0) {
    const none: JsonFile[] = [];

    return none;
  }

  const names = picked
    .flatMap(({ answers }) => {
      return picksOf(answers, 'plugins');
    });
  const thirdParty = keysOf(THIRD_PARTY)
    .filter((name) => {
      return names.includes(name);
    })
    .map((name) => {
      const entry = {
        name,
        policy: POLICY,
        ...THIRD_PARTY[name],
      };

      return entry;
    });
  const ours = {
    name: 'linteljs',
    policy: POLICY,
    ...LINTELJS,
  };
  const marketplace = {
    name: 'linteljs',
    interface: { displayName: 'LintelJS project plugins' },
    plugins: [ours, ...thirdParty],
  };
  const files = [jsonFileOf('.agents/plugins/marketplace.json', marketplace)];

  return files;
};
