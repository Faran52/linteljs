import { treeBuild } from '@assemble/build/tree/treeBuild';
import { catalogsReader } from '@choices/read/catalogs/catalogsReader';
import { manifestReader } from '@choices/read/manifest/manifestReader';
import { TEMPLATES_ROOT } from '@disk';
import { planResolve } from '@resolve/plan/planResolve';

import type { Tree } from '../src/verify/constants';

// The Tree a target's defaults build from the shipped templates.
export const shippedTree = async (target: string): Promise<Tree> => {
  const questions = await manifestReader();
  const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, [target]);
  const plan = planResolve({
    directory: 'shop',
    projects: [{ answered: { target } }],
    host: {
      packageManager: 'pnpm',
      packageManagerVersion: '12.5.1',
      nodeVersion: '26.0.0',
    },
    install: false,
  }, questions, catalogOf);

  return await treeBuild(TEMPLATES_ROOT, questions, plan, '{}');
};
