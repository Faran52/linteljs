import { type Language } from '@config/types';

import { NAME_TOKEN } from '../../../verify/constants';

// iOS designates Chinese by script, so a region code would match no device language.
export const IOS_LOCALES: Partial<Record<Language, string>> = {
  'zh-CN': 'zh-Hans',
  'zh-TW': 'zh-Hant',
};

export const CONFIG_FILE = 'app.config.ts';

export const ROUTER_PLUGIN = "    'expo-router',\n";

export const APP_ID_PREFIX = 'com.anonymous.';

export const APP_ID_TOKEN = `${APP_ID_PREFIX}${NAME_TOKEN}`;

// Java's keywords and literals, which no segment of an Android package may be.
export const JAVA_RESERVED: readonly string[] = [
  'abstract',
  'assert',
  'boolean',
  'break',
  'byte',
  'case',
  'catch',
  'char',
  'class',
  'const',
  'continue',
  'default',
  'do',
  'double',
  'else',
  'enum',
  'extends',
  'false',
  'final',
  'finally',
  'float',
  'for',
  'goto',
  'if',
  'implements',
  'import',
  'instanceof',
  'int',
  'interface',
  'long',
  'native',
  'new',
  'null',
  'package',
  'private',
  'protected',
  'public',
  'return',
  'short',
  'static',
  'strictfp',
  'super',
  'switch',
  'synchronized',
  'this',
  'throw',
  'throws',
  'transient',
  'true',
  'try',
  'void',
  'volatile',
  'while',
];
