import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import {
  describe,
  expect,
  it,
} from 'vitest';

import { CHECKER_PATH } from '@assemble/build/tree/constants';
import { TEMPLATES_ROOT } from '@disk';

import { bannedPatternsMerge } from './bannedPatternsMerge';
import { LOCAL_DIRECTIVE } from './constants';

const SHIPPED = await readFile(join(TEMPLATES_ROOT, 'project', CHECKER_PATH), 'utf8');

const NO_BANNED = 'const PROJECT_BANNED: BannedPattern[] = [];';
const NO_SKIPPED = 'const PROJECT_SKIPPED: string[] = [];';

const SKIPPED = "const PROJECT_SKIPPED: string[] = ['src/legacy.ts'];";

const BANNED = `const PROJECT_BANNED: BannedPattern[] = [
  // An index like rows[0]; is the reason, not the end of the list.
  {
    name: 'rows[0]; or "]"',
    re: /rows\\[[\\]0]];'/u,
  },
  /* ]; */
  {
    name: \`a ] template\`,
    re: new RegExp(String.raw\`\\bfoo]\`),
    inComments: true,
  },
];`;

const UNDEFINED = "const PROJECT_BANNED: BannedPattern[] = [{ name: 'x', inComments: undefined }];";

const DOLLARS = 'const PROJECT_BANNED: BannedPattern[] = [{ name: `a$ \\${b}` }];';

const COMMENTED_IMPORT = "// import { BASE_SKIPPED } from './utils/bannedPatternsUtils.ts';\n";

const UNIMPORTED = `${COMMENTED_IMPORT}${SHIPPED.replace('  BASE_SKIPPED,\n', '')}`;

const IMPORTED_ELSEWHERE = `import { BASE_SKIPPED } from './own.ts';\n${UNIMPORTED}`;

const OTHER_IMPORTING = SHIPPED.replace('  checkBanned,\n', '  checkBanned,\n  OTHER_SKIPPED,\n');

const SPREADING = 'const PROJECT_SKIPPED: string[] = [...BASE_SKIPPED];';

const SPREADING_OTHER = 'const PROJECT_SKIPPED: string[] = [...OTHER_SKIPPED];';

const COMMENTED = `const PROJECT_BANNED: BannedPattern[] = [
  { /* first */ name: 'x', // why
    re: /x/u, /* off */ inComments: false },
];`;

const CALLING = `const PROJECT_BANNED: BannedPattern[] = [
  {
    name: 'todo',
    re: directive('TODO'),
  },
];`;

const IMPORTING = SHIPPED.replace('  checkBanned,\n', '  checkBanned,\n  directive,\n');

const fileOf = (banned: string, skipped = NO_SKIPPED, shipped = SHIPPED): string => {
  return shipped
    .replace(NO_BANNED, () => {
      return banned;
    })
    .replace(NO_SKIPPED, () => {
      return skipped;
    });
};

describe('bannedPatternsMerge', () => {
  it.each([
    ['empty', SHIPPED],
    ['filled, over several lines and with comments', fileOf(BANNED, SKIPPED)],
    ['calling directive, which it imports', fileOf(CALLING, SKIPPED, IMPORTING)],
    ['reading as a replacement pattern', fileOf(NO_BANNED, "const PROJECT_SKIPPED: string[] = ['$& and $`'];")],
    ['with a comment beside a key', fileOf(COMMENTED)],
    ['leaving a field undefined', fileOf(UNDEFINED)],
    ['with a dollar in a template', fileOf(DOLLARS)],
    ['spreading what the file imports', fileOf(NO_BANNED, SPREADING)],
  ])('leaves a file alone that differs only in its lists: %s', (_lists, current) => {
    const merged = bannedPatternsMerge(current, SHIPPED);

    expect(merged).toBe(current);
  });

  it('replaces the rest of the file', () => {
    const lists = fileOf(BANNED, SKIPPED);
    const current = lists
      .replace("'strict'", "'relaxed'")
      .replace("  '.svelte',\n", '');

    const merged = bannedPatternsMerge(current, SHIPPED);

    expect(current).not.toBe(lists);
    expect(merged).toBe(lists);
  });

  it('keeps the line endings of the file', () => {
    const lists = fileOf(BANNED, SKIPPED);
    const current = lists.replaceAll('\n', '\r\n');

    const merged = bannedPatternsMerge(current, SHIPPED);

    expect(merged).toBe(current);
  });

  it('imports the directive a 1.x file declared itself', () => {
    const current = `${LOCAL_DIRECTIVE}\n\n${CALLING}\n\n${NO_SKIPPED}\n`;
    const expected = fileOf(CALLING, NO_SKIPPED, IMPORTING);

    const merged = bannedPatternsMerge(current, SHIPPED);

    expect(merged).toBe(expected);
  });

  it('imports it once where the new file does already', () => {
    const current = fileOf(CALLING, NO_SKIPPED, IMPORTING);

    const merged = bannedPatternsMerge(current, IMPORTING);

    expect(merged).toBe(current);
  });

  it('takes the list itself, not one a comment or a longer name holds', () => {
    const others = `// const PROJECT_SKIPPED: string[] = ['src/old.ts'];
const PROJECT_SKIPPED_LEGACY: string[] = ['src/older.ts'];
${SKIPPED}`;
    const current = fileOf(NO_BANNED, others);
    const expected = fileOf(NO_BANNED, SKIPPED);

    const merged = bannedPatternsMerge(current, SHIPPED);

    expect(merged).toBe(expected);
  });

  it.each([
    ['holds neither list', 'export const run = () => {};\n'],
    ['holds one list of the two', `${NO_BANNED}\n`],
    ['declares a list twice', `${SHIPPED}\n${SKIPPED}\n`],
    ['never closes a list', `${NO_SKIPPED}\nconst PROJECT_BANNED: BannedPattern[] = [\n  { name: 'x' },\n`],
    ['builds a list from another', fileOf('const PROJECT_BANNED: BannedPattern[] = OTHERS;')],
    ['calls a method on the list', fileOf('const PROJECT_BANNED: BannedPattern[] = [].concat(OTHERS);')],
    ['adds to a list later', `${SHIPPED}\nPROJECT_SKIPPED.push('src/legacy.ts');\n`],
    ['spreads an import ours does not make', fileOf(NO_BANNED, SPREADING_OTHER, OTHER_IMPORTING)],
    ['spreads a const of its own beside a commented import', fileOf(NO_BANNED, SPREADING, UNIMPORTED)],
    ['spreads a const of another file', fileOf(NO_BANNED, SPREADING, IMPORTED_ELSEWHERE)],
    ['calls a directive of its own', `const directive = mine;\n${fileOf(CALLING)}`],
  ])('answers null for a file that %s', (_reason, current) => {
    const merged = bannedPatternsMerge(current, SHIPPED);

    expect(merged).toBeNull();
  });

  it.each([
    ['a const of its own', "{ name: 'x', re: MINE }"],
    ['a const by shorthand', "{ name: 'x', re }"],
    ['a const by a condition', "{ name: 'x', re: true ? MINE : /x/ }"],
    ['a list it spreads', '...MINE'],
    ['a const in a template', '{ name: `${MINE}`, re: /x/ }'],
    ['a const in a quote in a template', '`\'${MINE}\'`'],
    ['a const with an accent', '...ñ'],
  ])('answers null for a list that reads %s', (_reason, entry) => {
    const current = fileOf(`const PROJECT_BANNED: BannedPattern[] = [${entry}];`);

    const merged = bannedPatternsMerge(current, SHIPPED);

    expect(merged).toBeNull();
  });

  it('answers null where the new file holds no such list', () => {
    const merged = bannedPatternsMerge(fileOf(BANNED), 'export const run = () => {};\n');

    expect(merged).toBeNull();
  });

  it('imports a name the utils file exports', async () => {
    const utils = await readFile(join(TEMPLATES_ROOT, 'project/scripts/utils/bannedPatternsUtils.ts'), 'utf8');

    expect(utils).toContain(LOCAL_DIRECTIVE.replace('const', 'export const'));
  });
});
