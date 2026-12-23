import { type RangeMove } from '@reconcile/types';

import { confirm } from '../../confirm/confirm';
import { type MainDeps } from '../../types';

export interface Offer {
  readonly heading: string;
  readonly question: string;
}

export interface Aside {
  readonly from: string;
  readonly to: string;
}

// `blocked` where nobody can answer: the step writes nothing and the run fails, so a script notices.
export type Approval = 'approved' | 'declined' | 'blocked';

// The root's own lines name no directory.
export const prefixOf = (dir: string): string => {
  return dir === '.' ? '' : `${dir}: `;
};

const tableOf = (moves: readonly RangeMove[]): string => {
  const widths = moves
    .map(({ name }) => {
      return name.length;
    });
  const width = Math.max(...widths);

  return moves
    .map(({
      name,
      from = 'none',
      to,
    }) => {
      return `  ${name.padEnd(width)}  ${from} -> ${to}`;
    })
    .join('\n');
};

export const upgradesOffer = (dir: string, moves: readonly RangeMove[]): Offer => {
  const prefix = prefixOf(dir);
  const offer: Offer = {
    heading: `${prefix}@linteljs/* versions behind:\n${tableOf(moves)}`,
    question: `${prefix}Update them in package.json?`,
  };

  return offer;
};

export const peersOffer = (dir: string, moves: readonly RangeMove[]): Offer => {
  const prefix = prefixOf(dir);
  const offer: Offer = {
    heading: `${prefix}lint dependencies missing or behind:\n${tableOf(moves)}`,
    question: `${prefix}Add or update them in package.json?`,
  };

  return offer;
};

export const lintConfigOffer = (path: string, asides: readonly Aside[]): Offer => {
  const replaced = asides
    .map(({ from }) => {
      return from;
    });
  const moved = asides
    .map(({ from, to }) => {
      return `${from} to ${to}`;
    });
  const offer: Offer = {
    heading: `Not the ESLint config linteljs writes: ${replaced.join(', ')}`,
    question: `Move ${moved.join(', ')} and write ${path}?`,
  };

  return offer;
};

export const approvalOf = async (offer: Offer, isYes: boolean, deps: MainDeps): Promise<Approval> => {
  deps.printer.notice(offer.heading);

  if (isYes) {
    return 'approved';
  }

  if (!deps.isTerminal) {
    return 'blocked';
  }

  const isAccepted = await confirm(deps.prompter, offer.question);

  return isAccepted ? 'approved' : 'declined';
};
