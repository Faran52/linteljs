import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { QUESTIONS } from '@config/vocabulary';

import { schemaFor } from '@answers/utils/schemaUtils';
import { vocabularyFor } from '@answers/utils/vocabularyUtils';

import { CURRENT_SCHEMA_VERSION } from '../../src/answers';
import questions from '../../templates/common/questions.json' with { type: 'json' };

const ROOT = join(import.meta.dirname, '../../../..');
const FILE = `linteljs.config.v${String(CURRENT_SCHEMA_VERSION)}.schema.json`;
const schema = schemaFor(QUESTIONS);
const vocabulary = vocabularyFor(questions);

const SCHEMA_DIRS = ['schemas', 'packages/create/templates/schemas'];

for (const dir of SCHEMA_DIRS) {
  writeFileSync(join(ROOT, dir, FILE), schema);
}

writeFileSync(join(ROOT, 'packages/create/src/config/vocabulary.ts'), vocabulary);
