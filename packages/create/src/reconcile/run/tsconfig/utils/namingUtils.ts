import { isNil } from 'es-toolkit';

import { type Content, textOf } from '@utils/contentUtils';
import { parsedAs } from '@utils/objectUtils';

import { CONFIG_PATH } from '@answers/constants';
import {
  isShare,
  type Share,
  stringRecordOf,
} from '@assemble/utils/shareUtils';

import { type Tree } from '../../../../verify/constants';
import { type World } from '../../../types';
import { MANIFEST } from '../../standard/constants';

import {
  type BuildNames,
  type BuildScripts,
  buildScriptsOf,
  type GateCall,
} from './buildScriptUtils';

export interface Naming {
  readonly rewritten: BuildScripts['rewritten'];
  readonly named: BuildScripts['named'];
  readonly left: BuildScripts['left'];
  // What the run says of a build that still runs a script of the gate.
  readonly calling: readonly string[];
}

export const packageJsonOf = (world: World): Share => {
  const text = textOf(world.get(MANIFEST));

  return parsedAs(text, isShare) ?? {};
};

// `tsc` alone checks nothing in a config that only references others.
export const builtScripts = (content: Content): string => {
  const text = textOf(content);

  return text.replaceAll('tsc --noEmit', 'tsc -b --noEmit');
};

const callNoticeOf = ({
  name,
  gate,
  command,
}: GateCall): string => {
  const effect = gate === 'check'
    ? 'runs your build in turn, so the two never end'
    : 'may check more, such as your tests, so a type error there stops it';

  return `Your ${name} script runs ${gate}, which is linteljs's now and ${effect}. Put `
    + `\`${command}\`, which it ran before, in the place of the call.`;
};

// None in a project a run has been through, whose scripts of those names are ours.
const gateScriptsOf = (tree: Tree, world: World, isBuilt: boolean): Record<string, string> => {
  const record = world.get(CONFIG_PATH);
  const write = tree.writes
    .find(({ path }) => {
      return path === MANIFEST;
    });

  if (!isNil(record) || write === undefined) {
    return {};
  }

  const content = isBuilt ? builtScripts(write.content) : write.content;
  const ours: World = new Map([[MANIFEST, content]]);
  const manifest = packageJsonOf(ours);

  return stringRecordOf(manifest, 'scripts');
};

// `names` is null where no `tsc -b` changes.
export const namingOf = (tree: Tree, world: World, names: BuildNames | null, isBuilt = false): Naming => {
  const manifest = packageJsonOf(world);
  const scripts = stringRecordOf(manifest, 'scripts');
  const ours = gateScriptsOf(tree, world, isBuilt);
  const {
    rewritten,
    named,
    left,
    calls,
  } = buildScriptsOf(scripts, names, ours);
  const naming: Naming = {
    rewritten,
    named,
    left,
    calling: calls
      .map((call) => {
        return callNoticeOf(call);
      }),
  };

  return naming;
};
