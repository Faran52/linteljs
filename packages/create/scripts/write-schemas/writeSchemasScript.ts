import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { isQuestionList } from '@answers/utils/readUtils';
import { schemaFor } from '@answers/utils/schemaUtils';
import { vocabularyFor } from '@answers/utils/vocabularyUtils';
import { requiredByTargetOf } from '@choices/read/catalog/catalogReader';
import { manifestReader } from '@choices/read/manifest/manifestReader';
import { TEMPLATES_ROOT } from '@disk';

import { CURRENT_SCHEMA_VERSION } from '../../src/answers';
import questions from '../../templates/common/questions.json' with { type: 'json' };

const ROOT = join(import.meta.dirname, '../../../..');
const FILE = `linteljs.config.v${String(CURRENT_SCHEMA_VERSION)}.schema.json`;

if (!isQuestionList(questions)) {
  throw new Error('questions.json does not fit QuestionData');
}

const manifest = await manifestReader();
const requiredByTarget = await requiredByTargetOf(manifest, TEMPLATES_ROOT);
const schema = schemaFor(questions, requiredByTarget);
const vocabulary = vocabularyFor(questions);

const SCHEMA_DIRS = ['schemas', 'packages/create/templates/schemas'];

for (const dir of SCHEMA_DIRS) {
  writeFileSync(join(ROOT, dir, FILE), schema);
}

writeFileSync(join(ROOT, 'packages/create/src/config/vocabulary.ts'), vocabulary);
