import { posix } from 'node:path';

import { partition, uniq } from 'es-toolkit';

import { freeBackup } from '@disk';
import { TYPESCRIPT_FLOOR } from '@reconcile/run/standard/constants';
import { isBehind } from '@reconcile/run/utils/moveUtils';
import {
  type Change,
  type DependencyMoves,
  type RangeMove,
} from '@reconcile/types';

import { TYPESCRIPT } from '../../constants';
import { type MainDeps } from '../../types';

import { type Draft, type RangeDraft } from './draftUtils';
import {
  type Approval,
  approvalOf,
  type Aside,
  lintConfigOffer,
  type Offer,
  peersOffer,
  requiredHeadingOf,
  upgradesOffer,
} from './offerUtils';

export interface Decision {
  readonly changes: readonly Change[];
  readonly isBlocked: boolean;
  readonly addsPeers: boolean;
}

// A draft whose TypeScript goes in unasked.
interface SplitDraft extends RangeDraft {
  readonly required: readonly RangeMove[];
}

const isRequired = ({ name, from }: RangeMove): boolean => {
  return name === TYPESCRIPT && from !== undefined && isBehind(from, TYPESCRIPT_FLOOR);
};

const splitOf = (draft: RangeDraft): SplitDraft => {
  const [required, peers] = partition([...draft.peers], isRequired);
  const split: SplitDraft = {
    ...draft,
    required,
    peers,
  };

  return split;
};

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
  const { dir, lintConfig } = draft;
  const ranges = draft.ranges.map(splitOf);
  const approvals = new Set<Approval>();
  const changes: Change[] = [];

  const isApproved = async (offer: Offer): Promise<boolean> => {
    const approval = await approvalOf(offer, isYes, deps);

    approvals.add(approval);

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

  const forced = ranges
    .filter(({ required }) => {
      return required.length > 0;
    });

  if (forced.length > 0) {
    const heading = requiredHeadingOf(dir, forced);

    deps.printer.notice(heading);
  }

  const isUpgraded = await isMoved('upgrades', upgradesOffer);
  const addsPeers = await isMoved('peers', peersOffer);
  // By path, since a Bun root keeps its catalog in the package.json its own ranges are in.
  const contents = new Map<string, string>();

  for (const {
    path,
    text,
    merge,
    required,
    upgrades,
    peers,
  } of ranges) {
    const moves = [
      ...required,
      ...(isUpgraded ? upgrades : []),
      ...(addsPeers ? peers : []),
    ];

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
    isBlocked: approvals.has('blocked'),
    addsPeers: addsPeers || forced.length > 0,
  };

  return decision;
};
