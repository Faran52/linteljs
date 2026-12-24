// Writes the config schema's two copies and `vocabulary.ts` from questions.json; fails when that changed one.
import { join } from 'node:path';
import process from 'node:process';

import { isQuestionList } from '@answers/utils/readUtils';
import { schemaFor } from '@answers/utils/schemaUtils';
import { vocabularyFor } from '@answers/utils/vocabularyUtils';
import { requiredByTargetOf } from '@choices/read/catalog/catalogReader';
import { manifestReader } from '@choices/read/manifest/manifestReader';
import { TEMPLATES_ROOT } from '@disk';

import { writeChanged } from '../../../../scripts/utils/codegenUtils';
import { CURRENT_SCHEMA_VERSION } from '../../src/answers';
import questions from '../../templates/common/questions.json' with { type: 'json' };
import { log, logError } from '../../templates/project/scripts/utils/loggerUtils';

const ROOT = join(import.meta.dirname, '../../../..');
const FILE = `linteljs.config.v${String(CURRENT_SCHEMA_VERSION)}.schema.json`;

if (!isQuestionList(questions)) {
  throw new Error('questions.json does not fit QuestionData');
}

const manifest = await manifestReader();
const requiredByTarget = await requiredByTargetOf(manifest, TEMPLATES_ROOT);
const schema = schemaFor(questions, requiredByTarget);
const vocabulary = vocabularyFor(questions);

const GENERATED: [string, string][] = [
  [`schemas/${FILE}`, schema],
  [`packages/create/templates/schemas/${FILE}`, schema],
  ['packages/create/src/config/vocabulary.ts', vocabulary],
];

const stale = GENERATED
  .filter(([path, text]) => {
    const file = join(ROOT, path);

    return writeChanged(file, text);
  })
  .map(([path]) => {
    return path;
  });

if (stale.length === 0) {
  log('the config schema and vocabulary.ts are current');
}
else {
  logError(`stale and rewritten, commit them:\n${stale.join('\n')}`);
  process.exitCode = 1;
}
