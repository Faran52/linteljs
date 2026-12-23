import { uniq } from 'es-toolkit';

import { type Catalog, catalogReader } from '../catalog/catalogReader';
import { type Question } from '../manifest/manifestReader';

export type CatalogOf = (target: string) => Catalog;

// One catalog per distinct target, since what is offered depends on the shell.
export const catalogsReader = async (
  questions: readonly Question[],
  root: string,
  targets: readonly string[],
): Promise<CatalogOf> => {
  const reads = uniq(targets)
    .map(async (target) => {
      const catalog = await catalogReader(questions, root, target);
      const entry: [string, Catalog] = [target, catalog];

      return entry;
    });
  const entries = await Promise.all(reads);
  const catalogs = new Map(entries);

  return (target) => {
    const catalog = catalogs.get(target);

    if (catalog === undefined) {
      throw new Error(`no catalog was read for ${target}`);
    }

    return catalog;
  };
};
