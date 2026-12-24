import { join } from 'node:path';

import { isString } from 'es-toolkit';

import { isValueOf, parsedAs } from '@utils/objectUtils';

import { type AnswerKey } from '@answers';
import { COMMON_ROOT } from '@assemble/build/tree/constants';
import {
  isShare,
  type Share,
  shareOf,
  stringsOf,
} from '@assemble/utils/shareUtils';
import { directoriesIn, readIfPresent } from '@disk';

import { shellOf, shellOffersOf } from '../../utils/shellUtils';
import { type Answered, type Question } from '../manifest/manifestReader';

export interface Catalog {
  // Per question with a folder in the shell, the values its value and group folders cover.
  values: Partial<Record<AnswerKey, string[]>>;
  // Absent where the shell places no i18n files.
  languages?: string[];
  defaults: Answered;
}

// English ships with the shared i18n files; every other language has a folder of its own.
const LANGUAGE_FOLDERS = ['shared/i18n/locales', 'shared/languages'];

const shareAt = async (path: string): Promise<Share> => {
  const text = await readIfPresent(path);
  const share = text === null ? {} : parsedAs(text, isShare);

  if (share === null) {
    throw new Error(`${path} is not an object`);
  }

  return share;
};

// A `<value>-off` folder is picked when its value is absent, so it names a value but offers none.
const servedBy = (name: string, groups: Share): string[] => {
  if (name.endsWith('-off')) {
    const offValue = name.slice(0, -'-off'.length);
    const named = [offValue];

    return named;
  }

  const own = [name];

  return Object.hasOwn(groups, name) ? stringsOf(groups, name) : own;
};

// Only the top level of the question folder offers; deeper folders are content for a combination.
const valuesOf = async (root: string, folder: string, question: Question): Promise<string[]> => {
  const share = await shareAt(join(root, folder, 'share.json'));
  const groups = shareOf(share, 'groups');
  const names = await directoriesIn(join(root, folder));

  const offered = names
    .flatMap((name) => {
      const served = servedBy(name, groups);
      const unknown = served
        .filter((value) => {
          return value === 'none' ? question.none === undefined : !isValueOf(value, question.values);
        });

      if (unknown.length > 0) {
        throw new Error(`${folder}/${name} names no value of ${question.key}: ${unknown.join(', ')}`);
      }

      return name.endsWith('-off') ? [] : served;
    });

  // Overlapping groups serve a value more than once; keep its first place.
  const unique = [...new Set(offered)];

  return unique;
};

const defaultsOf = (share: Share): Answered => {
  const defaults = shareOf(share, 'defaults');
  const entries = Object.entries(defaults)
    .map(([key, value]) => {
      const picked = typeof value === 'string' ? value : stringsOf(defaults, key);
      const entry: [string, string | string[]] = [key, picked];

      return entry;
    });

  return Object.fromEntries(entries);
};

// `root` holds `shells/<shell>/<question key>/<value or group>/` and `LANGUAGE_FOLDERS`; the target names the shell.
export const catalogReader = async (
  questions: readonly Question[],
  root: string,
  target: string,
): Promise<Catalog> => {
  const shellFolder = join('shells', shellOf(questions, target));
  const folders = await directoriesIn(join(root, shellFolder));
  const asked = questions
    .filter((question) => {
      return folders.includes(question.key);
    })
    .map(async (question) => {
      const values = await valuesOf(root, join(shellFolder, question.key), question);
      const entry: [AnswerKey, string[]] = [question.key, values];

      return entry;
    });
  const values = await Promise.all(asked);
  const languageReads = LANGUAGE_FOLDERS
    .map(async (folder) => {
      return await directoriesIn(join(root, folder));
    });
  const languages = await Promise.all(languageReads);
  const common = await shareAt(join(root, COMMON_ROOT, 'share.json'));
  const share = await shareAt(join(root, shellFolder, 'share.json'));
  const { i18n } = shareOf(share, 'place');
  const found: Catalog = {
    values: Object.fromEntries(values),
    ...(isString(i18n) ? { languages: languages.flat() } : {}),
    defaults: {
      ...defaultsOf(common),
      ...defaultsOf(share),
    },
  };

  return found;
};

// Each target's required keys, for the config schema to hold the same record the reader does.
export const requiredByTargetOf = async (
  questions: readonly Question[],
  root: string,
): Promise<Record<string, readonly AnswerKey[]>> => {
  const targets = questions
    .filter((question) => {
      return question.key === 'target';
    })
    .flatMap((question) => {
      return Object.keys(question.values);
    });
  const entries = targets
    .map(async (target) => {
      const catalog = await catalogReader(questions, root, target);
      const entry: [string, readonly AnswerKey[]] = [target, shellOffersOf(questions, catalog).required];

      return entry;
    });
  const resolved = await Promise.all(entries);

  return Object.fromEntries(resolved);
};
