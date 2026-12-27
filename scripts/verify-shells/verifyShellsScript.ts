// Builds each distinct shell selection once and runs every verify check on it; any finding fails.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';

import { uniqBy } from 'es-toolkit';

import { MANAGER_FLOORS } from '@config/constants';
import { type Host } from '@config/types';

import { selectionBuild, selectionOf } from '@assemble/build/tree/treeBuild';
import { DISK } from '@assemble/read/drawer/drawerReader';
import { catalogReader } from '@choices/read/catalog/catalogReader';
import { type Answered, manifestReader } from '@choices/read/manifest/manifestReader';
import { configRecord } from '@choices/record/config/configRecord';
import { shellOffersOf } from '@choices/utils/shellUtils';
import { TEMPLATES_ROOT } from '@disk';
import { planResolve } from '@resolve/plan/planResolve.ts';
import { type RawAnswers } from '@resolve/types.ts';
import { hostOf } from '@terminal/host/host.ts';

import { missingExportCheck } from '../../packages/create/src/verify/check/missing-export/missingExportCheck.ts';
import { checksRun } from '../../packages/create/src/verify/run/checks/checksRun.ts';
import { log, logError } from '../../packages/create/templates/project/scripts/utils/loggerUtils.ts';

import {
  type Gap,
  OTHER_MANAGERS,
  PROJECT_NAME,
  REPORT_DIR,
} from './constants.ts';
import {
  gapsAdd,
  occurrencesOf,
  summaryOf,
} from './utils/reportUtils.ts';
import {
  answerSetsOf,
  cachedDisk,
  selectionKeyOf,
  targetsOf,
} from './utils/selectionUtils.ts';

const { values } = parseArgs({
  options: {
    all: { type: 'boolean' },
    shell: { type: 'string' },
  },
});
const every = values.all === true;

const questions = await manifestReader();
const targets = targetsOf(questions)
  .filter((target) => {
    return values.shell === undefined || target === values.shell;
  });

if (targets.length === 0) {
  logError(`no target named ${String(values.shell)}`);
  process.exitCode = 1;
}

const disk = cachedDisk(DISK);
const found: Gap[] = [];

mkdirSync(REPORT_DIR, { recursive: true });

for (const target of targets) {
  const host = await hostOf(process.cwd());

  if (typeof host === 'string') {
    throw new Error(host);
  }

  const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);
  const answerSets = answerSetsOf(questions, catalog, target, every);
  const hostRuns = answerSets
    .map((answers) => {
      const run: [Host, Answered] = [host, answers];

      return run;
    });
  const managerSets = uniqBy(answerSets, ({ layout }) => {
    return layout;
  });
  const managerRuns = OTHER_MANAGERS
    .flatMap((packageManager) => {
      const managerHost: Host = {
        ...host,
        packageManager,
        packageManagerVersion: MANAGER_FLOORS[packageManager],
      };

      return managerSets
        .map((answers) => {
          const run: [Host, Answered] = [managerHost, answers];

          return run;
        });
    });
  const runs = [...hostRuns, ...managerRuns];
  const built = new Set<string>();
  const gaps = new Map<string, Gap>();

  for (const [runHost, answers] of runs) {
    const raw: RawAnswers = {
      directory: PROJECT_NAME,
      projects: [{ answered: answers }],
      host: runHost,
      install: true,
    };
    const plan = planResolve(raw, questions, () => {
      return catalog;
    });
    const record = configRecord(plan, () => {
      return shellOffersOf(questions, catalog);
    });
    const selection = await selectionOf(TEMPLATES_ROOT, questions, plan, record, disk);
    const key = selectionKeyOf(selection);

    if (!built.has(key)) {
      const tree = await selectionBuild(selection, disk.readIfPresent);

      built.add(key);
      gapsAdd(gaps, key.split('\n'), [...checksRun(tree), ...missingExportCheck(tree)]);
    }
  }

  const report = [...gaps.values()];

  writeFileSync(join(REPORT_DIR, `${target}.json`), `${JSON.stringify(report, null, 2)}\n`);
  log(`${target}: ${String(built.size)} distinct selections of ${String(runs.length)} answer sets`);

  for (const line of summaryOf(report)) {
    log(line);
  }

  found.push(...report);
}

const occurrences = occurrencesOf(found);
const totals = `${String(found.length)} distinct findings in ${String(occurrences)} occurrences`;

if (found.length > 0) {
  logError(`${totals}, full lists in ${REPORT_DIR}`);
  process.exitCode = 1;
}
else {
  log(totals);
}
