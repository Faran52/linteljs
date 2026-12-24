// The languages and the direction an Expo project declares, read off the native projects `expo prebuild` writes.
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { isEqual, union } from 'es-toolkit';

import { type E2eCase } from './caseUtils.ts';
import { type Runner } from './commandUtils.ts';
import { manifestRecordOf } from './projectUtils.ts';
import { toolIn } from './toolUtils.ts';

// Apple's codes name Chinese by script.
const IOS_CODES: Readonly<Record<string, string>> = {
  'zh-CN': 'zh-Hans',
  'zh-TW': 'zh-Hant',
};

const RIGHT_TO_LEFT = 'ar';

const languagesOf = ({ flags }: E2eCase): string[] => {
  const at = flags.indexOf('--languages');
  const value = at === -1 ? '' : String(flags[at + 1]);
  const chosen = value
    .split(',')
    .filter((language) => {
      return language !== '';
    });
  const declared = chosen.length === 0 ? [] : union(['en'], chosen);

  return declared;
};

const capturedIn = (text: string, pattern: RegExp): string[] => {
  const matches = [...text.matchAll(pattern)];

  return matches
    .map(([, captured]) => {
      return String(captured);
    });
};

const plistRead = (dir: string): string => {
  const paths = globSync('ios/*/Info.plist', { cwd: dir });

  if (paths.length !== 1) {
    throw new Error(`prebuild wrote ${String(paths.length)} Info.plist files: ${paths.join(', ')}`);
  }

  const path = join(dir, ...paths);

  return readFileSync(path, 'utf8');
};

const expectListed = (where: string, listed: readonly string[], expected: readonly string[]): void => {
  if (!isEqual(listed, expected)) {
    throw new Error(`${where} lists [${listed.join(', ')}], not [${expected.join(', ')}]`);
  }
};

// Either key resets at every launch the direction the app chose, so an app with Arabic carries none.
const directionKeysOf = (languages: readonly string[]): string[] => {
  const keys = languages.includes(RIGHT_TO_LEFT) ? [] : ['ExpoLocalization_supportsRTL'];

  return keys;
};

const iosDeclared = (dir: string, languages: readonly string[]): void => {
  const plist = plistRead(dir);
  const [localizations = ''] = capturedIn(plist, /<key>CFBundleLocalizations<\/key>\s*<array>(.*?)<\/array>/gsu);
  const listed = capturedIn(localizations, /<string>(.*?)<\/string>/gu);
  const expected = languages
    .map((language) => {
      return IOS_CODES[language] ?? language;
    });

  expectListed('Info.plist', listed, expected);

  const directions = capturedIn(plist, /<key>(ExpoLocalization_\w+RTL)<\/key>/gu);

  expectListed('the direction keys of Info.plist', directions, directionKeysOf(languages));
};

const androidDeclared = (dir: string, languages: readonly string[]): void => {
  const main = join(dir, 'android/app/src/main');
  const strings = readFileSync(join(main, 'res/values/strings.xml'), 'utf8');
  const manifest = readFileSync(join(main, 'AndroidManifest.xml'), 'utf8');
  const directions = capturedIn(strings, /name="(ExpoLocalization_\w+RTL)"/gu);
  const rightToLeft = String(languages.includes(RIGHT_TO_LEFT));

  expectListed('android:supportsRtl', capturedIn(manifest, /android:supportsRtl="(.*?)"/gu), [rightToLeft]);
  expectListed('the direction keys of strings.xml', directions, directionKeysOf(languages));

  if (languages.length === 0) {
    return;
  }

  const locales = readFileSync(join(main, 'res/xml/locales_config.xml'), 'utf8');

  expectListed('locales_config.xml', capturedIn(locales, /<locale android:name="(.*?)"/gu), languages);
  expectListed('android:localeConfig', capturedIn(manifest, /android:localeConfig="(.*?)"/gu), ['@xml/locales_config']);
};

// The last step of a case: prebuild changes package.json.
export const nativeLanguagesDeclared = async (
  item: E2eCase,
  run: Runner,
  dirs: readonly string[],
  root: string,
): Promise<void> => {
  const languages = languagesOf(item);
  const dir = dirs
    .find((project) => {
      const dependencies = manifestRecordOf(project, 'dependencies');

      return Object.hasOwn(dependencies, 'expo');
    });

  if (dir === undefined) {
    return;
  }

  await run({
    step: 'expo prebuild',
    argv: [
      toolIn(dir, root, 'expo'),
      'prebuild',
      '--no-install',
      '--platform',
      'all',
    ],
    cwd: dir,
  });

  iosDeclared(dir, languages);
  androidDeclared(dir, languages);
};
