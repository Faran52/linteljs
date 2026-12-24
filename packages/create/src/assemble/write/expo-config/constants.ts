import { type Language } from '@config/types';

// iOS designates Chinese by script, so a region code would match no device language.
export const IOS_LOCALES: Partial<Record<Language, string>> = {
  'zh-CN': 'zh-Hans',
  'zh-TW': 'zh-Hant',
};

export const ROUTER_PLUGIN = "    'expo-router',\n";
