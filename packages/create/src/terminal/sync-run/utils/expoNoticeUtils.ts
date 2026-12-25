import { posix } from 'node:path';

import { isString } from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import { EXPO_CONFIG_PATH } from '@assemble/build/tree/constants';
import { chosenLanguagesOf } from '@assemble/write/utils/languageUtils';
import { type ExpoGap, expoLanguagesRun } from '@reconcile/run/expo-languages/expoLanguagesRun';
import { type World } from '@reconcile/types';
import { type Plan, type PlannedProject } from '@resolve/types';

const indentOf = (line: string): number => {
  return line.length - line.trimStart().length;
};

const gapTextOf = ({ place, lines }: ExpoGap): string => {
  const [first] = lines;
  const depth = indentOf(textOf(first));
  const shown = lines
    .map((line) => {
      return `    ${line.slice(depth)}`;
    });

  const text = [`  ${place}:`, ...shown];

  return text.join('\n');
};

const noticesOf = ({ dir, answers }: PlannedProject, world: World): string[] => {
  const path = posix.join(dir, EXPO_CONFIG_PATH);
  const config = world.get(path);

  if (answers.target !== 'expo' || !isString(config)) {
    return [];
  }

  const languages = chosenLanguagesOf(answers);
  const gaps = expoLanguagesRun(config, languages);

  if (gaps.length === 0) {
    return [];
  }

  const heading = `${path} is yours and lacks languages that linteljs.config.json records. Add these lines to it:`;

  const notices = [[heading, ...gaps.map(gapTextOf)].join('\n')];

  return notices;
};

// What each Expo project's own app.config.ts lacks for the languages recorded since it was written.
export const expoNoticesOf = ({ projects }: Plan, world: World): string[] => {
  return projects
    .flatMap((project) => {
      return noticesOf(project, world);
    });
};
