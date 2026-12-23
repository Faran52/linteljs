import { posix } from 'node:path';

import { uniq } from 'es-toolkit';

import { freeBackup } from '@disk';
import {
  type Change,
  type DependencyMoves,
  type RangeMove,
} from '@reconcile/types';

import { type MainDeps } from '../../types';

import { type Draft } from './draftUtils';
import {
  type Approval,
  approvalOf,
  type Aside,
  lintConfigOffer,
  type Offer,
  peersOffer,
  upgradesOffer,
} from './offerUtils';

export interface Decision {
  readonly changes: readonly Change[];
  // Each ESLint config the changes move aside, and where to.
  readonly asides: readonly Aside[];
  readonly isBlocked: boolean;
  readonly addsPeers: boolean;
}

const asidesOf = async ({ lintConfig }: Draft, root: string): Promise<Aside[]> => {
  const asides: Aside[] = [];

  for (const { replaces } of lintConfig) {
    if (replaces !== undefined) {
      const to = await freeBackup(root, replaces);

      asides.push({
        from: replaces,
        to,
      });
    }
  }

  return asides;
};

// The steps of one directory, asked in turn.
export const decisionOf = async (draft: Draft, isYes: boolean, deps: MainDeps): Promise<Decision> => {
  const {
    dir,
    ranges,
    lintConfig,
  } = draft;
  const approvals: Approval[] = [];
  const changes: Change[] = [];

  const isApproved = async (offer: Offer): Promise<boolean> => {
    const approval = await approvalOf(offer, isYes, deps);

    approvals.push(approval);

    return approval === 'approved';
  };

  // One step for the directory, whichever of its files hold the ranges.
  const isMoved = async (
    kind: keyof DependencyMoves,
    offerOf: (dir: string, moves: readonly RangeMove[], files: readonly string[]) => Offer,
  ): Promise<boolean> => {
    const offered = ranges
      .filter(({ [kind]: moves }) => {
        return moves.length > 0;
      });

    if (offered.length === 0) {
      return false;
    }

    const files = offered
      .map(({ path }) => {
        return posix.basename(path);
      });
    const moves = offered
      .flatMap(({ [kind]: found }) => {
        return found;
      });
    const offer = offerOf(dir, moves, uniq(files));

    return await isApproved(offer);
  };

  const isUpgraded = await isMoved('upgrades', upgradesOffer);
  const addsPeers = await isMoved('peers', peersOffer);
  // By path, since a Bun root keeps its catalog in the package.json its own ranges are in.
  const contents = new Map<string, string>();

  for (const {
    path,
    text,
    merge,
    upgrades,
    peers,
  } of ranges) {
    const moves = [...(isUpgraded ? upgrades : []), ...(addsPeers ? peers : [])];

    if (moves.length > 0) {
      const content = merge(contents.get(path) ?? text, moves, path);

      contents.set(path, content);
    }
  }

  for (const [path, content] of contents) {
    changes.push({
      kind: 'update',
      path,
      content,
      needsApproval: true,
    });
  }

  const lintPath = posix.join(dir, 'eslint.config.ts');
  const asides = await asidesOf(draft, deps.cwd);
  const lintOffer = lintConfigOffer(lintPath, asides);
  // Nothing moves aside for a config the project lacks, so it is written unasked.
  const isWritten = asides.length === 0 || await isApproved(lintOffer);

  const written = isWritten ? lintConfig : [];

  const decision: Decision = {
    changes: [...changes, ...written],
    asides: isWritten ? asides : [],
    isBlocked: approvals.includes('blocked'),
    addsPeers,
  };

  return decision;
};
