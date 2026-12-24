// The languages an Expo project declares, read off the native projects `expo prebuild` writes.
import {
  globSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import { isEqual, union } from 'es-toolkit';

import { APP_ID } from '../constants.ts';

import { type E2eCase } from './caseUtils.ts';
import { type Runner } from './commandUtils.ts';
import { manifestRecordOf } from './projectUtils.ts';

const EXPORT = 'export default config;\n';

const IDENTIFIED_EXPORT = `export default {
  ...config,
  ios: {
    ...config.ios,
    bundleIdentifier: '${APP_ID}',
  },
  android: {
    ...config.android,
    package: '${APP_ID}',
  },
};
`;

// Apple's codes name Chinese by script.
const IOS_CODES: Readonly<Record<string, string>> = {
  'zh-CN': 'zh-Hans',
  'zh-TW': 'zh-Hant',
};

// A native project needs identifiers, which create leaves to the user and Expo cannot write into a TypeScript config.
export const appIdentified = (dir: string): void => {
  const path = join(dir, 'app.config.ts');
  const text = readFileSync(path, 'utf8');

  if (!text.includes(EXPORT)) {
    throw new Error(`${path} no longer ends in: ${EXPORT.trim()}`);
  }

  writeFileSync(path, text.replace(EXPORT, IDENTIFIED_EXPORT));
};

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

const iosDeclared = (dir: string, languages: readonly string[]): void => {
  const plist = plistRead(dir);
  const [localizations = ''] = capturedIn(plist, /<key>CFBundleLocalizations<\/key>\s*<array>(.*?)<\/array>/gsu);
  const listed = capturedIn(localizations, /<string>(.*?)<\/string>/gu);
  const expected = languages
    .map((language) => {
      return IOS_CODES[language] ?? language;
    });

  expectListed('Info.plist', listed, expected);

  // Either key resets at every launch the direction the app chose.
  const forced = capturedIn(plist, /<key>(ExpoLocalization_\w+RTL)<\/key>/gu);

  expectListed('the direction keys of Info.plist', forced, []);
};

const androidDeclared = (dir: string, languages: readonly string[]): void => {
  const main = join(dir, 'android/app/src/main');
  const locales = readFileSync(join(main, 'res/xml/locales_config.xml'), 'utf8');
  const strings = readFileSync(join(main, 'res/values/strings.xml'), 'utf8');
  const manifest = readFileSync(join(main, 'AndroidManifest.xml'), 'utf8');

  expectListed('locales_config.xml', capturedIn(locales, /<locale android:name="(.*?)"/gu), languages);
  expectListed('android:localeConfig', capturedIn(manifest, /android:localeConfig="(.*?)"/gu), ['@xml/locales_config']);
  expectListed('android:supportsRtl', capturedIn(manifest, /android:supportsRtl="(.*?)"/gu), ['true']);
  expectListed('the direction keys of strings.xml', capturedIn(strings, /name="(ExpoLocalization_\w+RTL)"/gu), []);
};

// The last step of a case: prebuild changes package.json, and the identifiers change the app config.
export const nativeLanguagesDeclared = async (item: E2eCase, run: Runner, dirs: readonly string[]): Promise<void> => {
  const languages = languagesOf(item);
  const dir = dirs
    .find((project) => {
      const dependencies = manifestRecordOf(project, 'dependencies');

      return Object.hasOwn(dependencies, 'expo');
    });

  if (dir === undefined || languages.length === 0) {
    return;
  }

  appIdentified(dir);

  await run({
    step: 'expo prebuild',
    argv: [
      // Not npx, which a project that names another manager in devEngines refuses.
      'node_modules/.bin/expo',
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
