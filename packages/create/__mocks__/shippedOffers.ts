import { QUESTIONS } from '@config/vocabulary';

import { keysOf } from '@utils/objectUtils';

import { type ShellOffers } from '@answers';
import { catalogReader } from '@choices/read/catalog/catalogReader';
import { manifestReader } from '@choices/read/manifest/manifestReader';
import { shellOffersOf } from '@choices/utils/shellUtils';
import { TEMPLATES_ROOT } from '@disk';

import type { TargetId } from '@config/types';

export type OffersOf = (target: TargetId) => ShellOffers;

// Every target's shell offers read once from the shipped catalog, as the lookup the config reader takes.
export const shippedOffers = async (): Promise<OffersOf> => {
  const questions = await manifestReader();
  const reads = keysOf(QUESTIONS[0].values)
    .map(async (target) => {
      const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);
      const entry: [TargetId, ShellOffers] = [target, shellOffersOf(questions, catalog)];

      return entry;
    });
  const entries = await Promise.all(reads);
  const byTarget = new Map(entries);

  return (target) => {
    const offers = byTarget.get(target);

    if (offers === undefined) {
      throw new Error(`no shell offers read for ${target}`);
    }

    return offers;
  };
};
