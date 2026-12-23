import { posix } from 'node:path';

import { freeBackup } from '@disk';
import { rangesMerge } from '@reconcile/merge/ranges/rangesMerge';
import { type Change, type RangeMove } from '@reconcile/types';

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
    manifest,
    upgrades,
    peers,
    lintConfig,
  } = draft;
  const approvals: Approval[] = [];
  const changes: Change[] = [];

  const isApproved = async (offer: Offer): Promise<boolean> => {
    const approval = await approvalOf(offer, isYes, deps);

    approvals.push(approval);

    return approval === 'approved';
  };

  const movesOf = async (
    offered: readonly RangeMove[],
    offerOf: (dir: string, moves: readonly RangeMove[]) => Offer,
  ): Promise<readonly RangeMove[]> => {
    if (offered.length === 0) {
      return offered;
    }

    const offer = offerOf(dir, offered);
    const isAccepted = await isApproved(offer);

    return isAccepted ? offered : [];
  };

  const upgraded = await movesOf(upgrades, upgradesOffer);
  const added = await movesOf(peers, peersOffer);
  const moves = [...upgraded, ...added];

  if (moves.length > 0) {
    const path = posix.join(dir, 'package.json');
    const content = rangesMerge(manifest, moves, path);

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
    addsPeers: added.length > 0,
  };

  return decision;
};
