// The lists the project fills; the rest of the file is ours.
export const PROJECT_LISTS: readonly string[] = ['PROJECT_BANNED', 'PROJECT_SKIPPED'];

export const LIST_GLOBALS: readonly string[] = [
  'RegExp',
  'String',
  'false',
  'new',
  'true',
  'undefined',
];

// Up to 1.x the checker held this itself, where it now sits in the utils file.
export const LOCAL_DIRECTIVE = `const directive = (name: string): RegExp => {
  return new RegExp(\`(?://|/\\\\*)\\\\s*\${name}\`);
};`;

// What a list is made of, the first that matches at each place.
export const LIST_TOKENS: readonly string[] = [
  // Comments.
  String.raw`\/\/.*`,
  String.raw`\/\*[\s\S]*?\*\/`,
  // Strings and templates.
  String.raw`'(?:\\.|[^'\\\n])*'`,
  String.raw`"(?:\\.|[^"\\\n])*"`,
  // One that reads a value is left to its marks.
  '`(?:\\\\[\\s\\S]|\\$(?!\\{)|[^\\\\`$])*`',
  // A regex, whose class may hold a bare slash.
  String.raw`\/(?:\\.|\[(?:\\.|[^\\\]\n])*\]|[^\/\[\\\n])+\/[a-z]*`,
  // A spread, a name, any other mark.
  String.raw`\.{3}`,
  String.raw`[\p{ID_Start}_$][\p{ID_Continue}$]*`,
  String.raw`\S`,
];

export const UTILS_NAMES = /(?<=^import \{)[^}]*(?=\} from ["']\.\/utils\/bannedPatternsUtils\.ts["'])/gmu;

export const IMPORT_ANCHOR = '  checkBanned,\n';
