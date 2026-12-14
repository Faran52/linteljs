// Builds each distinct shell selection once and runs every verify check on it; report-only until BLOCKING flips.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';

import { selectionBuild, selectionOf } from '@assemble/build/tree/treeBuild';
import { DISK } from '@assemble/read/drawer/drawerReader';
import { catalogReader } from '@choices/read/catalog/catalogReader';
import { manifestReader } from '@choices/read/manifest/manifestReader';
import { TEMPLATES_ROOT } from '@disk';
import { planResolve } from '@resolve/plan/planResolve.ts';
import { hostOf } from '@terminal/host/host.ts';

import { checksRun } from '../../packages/create/src/verify/run/checks/checksRun.ts';
import { log, logError } from '../../packages/create/templates/project/scripts/utils/loggerUtils.ts';

import {
  BLOCKING,
  type Gap,
  PROJECT_NAME,
  REPORT_DIR,
} from './constants.ts';
import {
  failsOn,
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
  // planResolve refuses every other layout until slice 5.
  const answerSets = answerSetsOf(questions, catalog, target, every)
    .filter(({ layout }) => {
      return layout === 'single';
    });
  const built = new Set<string>();
  const gaps = new Map<string, Gap>();

  for (const answers of answerSets) {
    const raw = {
      directory: PROJECT_NAME,
      answered: answers,
      host,
      install: true,
    };
    const [project] = planResolve(raw, questions, catalog).projects;
    const selection = await selectionOf(TEMPLATES_ROOT, questions, project, disk);
    const key = selectionKeyOf(selection);

    if (!built.has(key)) {
      const tree = await selectionBuild(selection, disk.readIfPresent);

      built.add(key);
      gapsAdd(gaps, key.split('\n'), checksRun(tree));
    }
  }

  const report = [...gaps.values()];

  writeFileSync(join(REPORT_DIR, `${target}.json`), `${JSON.stringify(report, null, 2)}\n`);
  log(`${target}: ${String(built.size)} distinct selections of ${String(answerSets.length)} answer sets`);

  for (const line of summaryOf(report)) {
    log(line);
  }

  found.push(...report);
}

const occurrences = occurrencesOf(found);
const totals = `${String(found.length)} distinct findings in ${String(occurrences)} occurrences`;

if (failsOn(BLOCKING, found)) {
  logError(`${totals}, full lists in ${REPORT_DIR}`);
  process.exitCode = 1;
}
else {
  log(`${totals}, report-only, full lists in ${REPORT_DIR}`);
}
