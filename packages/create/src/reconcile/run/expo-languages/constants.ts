import { type LocalePlatform } from '@assemble/write/utils/localizationUtils';

// A string matches first, so the slashes of a URL open no comment.
export const STRING_OR_COMMENT = /(?<string>(?<quote>['"`])(?:\\.|(?!\k<quote>).)*\k<quote>)|\/\/[^\n]*|\/\*.*?\*\//gsu;

export const QUOTED = /(?<quote>['"`])(?<value>[^'"`]*)\k<quote>/gu;

// What each list holds.
export const SHARED_LIST = /(?<=\bsupportedLocales['"]?\s*:\s*\[)[^\]]*/u;

export const PLATFORM_LISTS: Record<LocalePlatform, RegExp> = {
  ios: /(?<=\bsupportedLocales['"]?\s*:\s*\{[^}]*\bios['"]?\s*:\s*\[)[^\]]*/u,
  android: /(?<=\bsupportedLocales['"]?\s*:\s*\{[^}]*\bandroid['"]?\s*:\s*\[)[^\]]*/u,
};

export const OPTIONS = 'in the options of expo-localization';
