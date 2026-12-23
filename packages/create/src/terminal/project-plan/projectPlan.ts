import { treeBuild } from '@assemble/build/tree/treeBuild';
import { type CatalogOf } from '@choices/read/catalogs/catalogsReader';
import { type Question } from '@choices/read/manifest/manifestReader';
import { configRecord } from '@choices/record/config/configRecord';
import { shellOffersOf } from '@choices/utils/shellUtils';
import { TEMPLATES_ROOT } from '@disk';
import { planResolve } from '@resolve/plan/planResolve';
import { type Plan, type RawAnswers } from '@resolve/types';

import { type Tree } from '../../verify/constants';
import { checksRun } from '../../verify/run/checks/checksRun';
import { type Printer } from '../printer/printer';
import { staged } from '../utils/stageUtils';

export interface Planning {
  raw: RawAnswers;
  questions: readonly Question[];
  catalogOf: CatalogOf;
}

export interface Planned {
  plan: Plan;
  tree: Tree;
}

// The whole workspace, checked: a Tree with a finding is never returned.
export const projectPlan = async ({
  raw,
  questions,
  catalogOf,
}: Planning, sink: Printer): Promise<Planned> => {
  const planned = await staged(sink, 'Plan', async () => {
    const plan = planResolve(raw, questions, catalogOf);
    const record = configRecord(plan, (recorded) => {
      const catalog = catalogOf(recorded);

      return shellOffersOf(questions, catalog);
    });
    const tree = await treeBuild(TEMPLATES_ROOT, questions, plan, record);
    const built: Planned = {
      plan,
      tree,
    };

    return built;
  });

  const findings = checksRun(planned.tree);

  if (findings.length > 0) {
    for (const finding of findings) {
      sink.notice(`${finding.check} ${finding.path}: ${finding.detail}`);
    }

    throw new Error(`The planned tree failed ${String(findings.length)} check(s): nothing was written.`);
  }

  return planned;
};
