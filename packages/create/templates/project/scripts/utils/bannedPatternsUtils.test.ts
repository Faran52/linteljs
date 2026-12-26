import {
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  type BannedScan,
  BASE_SKIPPED,
  checkBanned,
  FLOORS,
} from './bannedPatternsUtils.ts';

const STRICT: BannedScan = {
  patterns: FLOORS.strict,
  skipped: BASE_SKIPPED,
  extensions: ['.ts', '.tsx'],
};

let cwd = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-banned-');
  cwd = await mkdtemp(prefix);
});

afterEach(async () => {
  vi.restoreAllMocks();

  await rm(cwd, {
    recursive: true,
    force: true,
  });
});

// What it logs when it fails, or '' when it passes.
const reportOf = (paths: string[], scan: BannedScan = STRICT): string => {
  const errors = vi.spyOn(console, 'error')
    .mockReturnValue();
  const code = checkBanned(paths, scan);
  const logged = errors.mock.calls
    .flat()
    .join('\n');

  return code === 0 ? '' : logged;
};

const checkFile = async (name: string, source: string, scan: BannedScan = STRICT): Promise<string> => {
  const path = join(cwd, name);
  await writeFile(path, source, 'utf8');

  return reportOf([path], scan);
};

const check = async (source: string): Promise<string> => {
  return checkFile('sample.ts', source);
};

describe('the escape hatches it exists to block', () => {
  it.each([
    ['as never', 'const value = input as never;\n'],
    ['as unknown', 'const value = input as unknown as Target;\n'],
    ['a bare unknown annotation', 'const value: unknown = load();\n'],
    ['an unknown return', 'const load = (): unknown => {\n  return 1;\n};\n'],
    ['a string index signature', 'interface Bag {\n  [key: string]: number;\n}\n'],
    ['an eslint-disable directive', '// eslint-disable-next-line no-console\nconsole.log(1);\n'],
    ['a ts-expect-error directive', '// @ts-expect-error wrong on purpose\nconst value = 1;\n'],
  ])('reports %s', async (_label, source) => {
    const actual = await check(source);
    expect(actual).not.toBe('');
  });
});

describe('the carve-out the rule file grants', () => {
  it.each([
    ['a narrowing type guard', 'const isTarget = (value: unknown): value is Target => {\n  return true;\n};\n'],
    ['the parsed payload it narrows', 'const parsed: unknown = JSON.parse(text);\n'],
    ['a guard parameter', 'const parsedAs = <T>(text: string, guard: (value: unknown) => value is T): T | null => {\n'],
    ['a guard type alias', 'type Guard<T> = (value: unknown) => value is T;\n'],
    ['a guard type spaced any way', 'type Guard<T> = ( value :unknown )=>value  is T;\n'],
    ['a dynamic import namespace', 'const loaded: unknown = await import(`./rules/${name}.ts`);\n'],
    ['a caught value', 'const messageOf = (error: unknown): string => {\n  return String(error);\n};\n'],
    ['a caught value named cause', 'const codeOf = (cause: unknown): string => {\n  return String(cause);\n};\n'],
    ['a caught value in a promise chain', 'run().catch((err: unknown) => {\n  report(err);\n});\n'],
    ['a caught value in an async promise chain', 'run().catch(async (e: unknown) => {\n  await report(e);\n});\n'],
    ['an asserting guard', 'function assertTarget(value: unknown): asserts value is Target {\n}\n'],
    ['an asserting guard spaced any way', 'function assertTarget(value: unknown): asserts  value is Target {\n}\n'],
    ['a guard with its type on the next line', 'const isTarget = (value: unknown): value is\nTarget => {\n'],
    ['a guard with one parameter per line', 'const isTarget = (\n  value: unknown,\n): value is Target => {\n'],
    [
      'a wrapped guard with parameters after the value',
      'const isTarget = (\n  value: unknown, // any\n  name: string,\n): value is Target => {\n',
    ],
    [
      'a wrapped guard that takes a guard',
      'const all = <T>(\n  value: unknown,\n  is: (item: unknown) => item is T,\n): value is T[] => {\n',
    ],
    ['a wrapped asserting guard', 'function assertTarget(\n  value: unknown,\n): asserts value is Target {\n}\n'],
    ['a labelled tuple element', 'const emit = defineEmits<{\n  change: [value: string];\n}>();\n'],
    ['a named tuple type', 'type Pair = [first: string, second: number];\n'],
  ])('allows %s', async (_label, source) => {
    const actual = await check(source);
    expect(actual).toBe('');
  });

  it('still blocks an unknown binding with no boundary behind it', async () => {
    const actual = await check('const loaded: unknown = other;\n');
    expect(actual).toContain('[: unknown]');
  });

  it.each([
    ['a callback answering a boolean', 'const f = (run: (value: unknown) => boolean): void => {\n'],
    ['a predicate on another name', 'const f = (run: (value: unknown) => other is T): void => {\n'],
    ['a second parameter beside it', 'const f = (error: unknown, name: string): string => {\n  return name;\n};\n'],
    ['an assertion that names no type', 'function assert(value: unknown): asserts value {\n}\n'],
    ['a wrapped parameter of no guard', 'const f = (\n  value: unknown,\n): boolean => {\n'],
    ['a binding above a guard', 'let value: unknown;\nconst isA = (value: string): value is A => {\n'],
    ['a binding above a guard of its own', 'let value: unknown;\nconst isA = (value: unknown): value is A => {\n'],
    ['a member above a guard', 'type A = { a: unknown }\nconst isA = (value: string): value is A => {\n'],
    ['a parameter above a guard', 'type F = (a: unknown) => void\nconst isA = (value: A | B): value is A => {\n'],
    ['a parameter named for anything else', 'const f = (value: unknown): string => {\n  return String(value);\n};\n'],
    ['a caught value in a wider list', 'const f = (name: string, error: unknown): string => {\n  return name;\n};\n'],
  ])('still blocks %s', async (_label, source) => {
    const actual = await check(source);
    expect(actual).toContain('[: unknown]');
  });
});

describe('each pattern, reported under its own name', () => {
  it.each([
    ['as unknown as', 'const value = input as unknown as Target;'],
    ['as unknown', 'const value = input as unknown;'],
    [': unknown', 'const value:unknown = load();'],
    ['=> unknown', 'type Load = () =>unknown;'],
    ['=> unknown', 'type Load = () => unknown;'],
    ['unknown[]', 'type List = unknown[];'],
    ['<unknown>', 'const cache = new Set<unknown>();'],
    ['@ts-ignore', '// @ts-ignore'],
    ['@ts-expect-error', '// @ts-expect-error wrong on purpose'],
    ['coverage ignore', '/* v8 ignore next 3 */'],
    ['coverage ignore', '// v8 ignore next'],
    ['coverage ignore', '/* c8 ignore start */'],
    ['coverage ignore', '// c8 ignore next'],
    ['coverage ignore', '/* istanbul ignore else */'],
    ['coverage ignore', '// istanbul  ignore next'],
    ['Record<string, unknown>', 'type Bag = Record<string,unknown>;'],
    ['Record<string, unknown>', 'type Bag = Record<string, unknown>;'],
    ['index signature', 'interface Bag { [key:string]: number }'],
    ['index signature', 'interface Bag { [key: string] : number }'],
    ['as never', 'const value = input as never'],
    ['as never', 'input as never;'],
    ['as never', "const value = (await import('./value.ts')) as never;"],
    ['as never', 'const value = input as never; export { value };'],
    ['as never', 'const value = input as never// a flush comment'],
    ['as never', 'const value = input/* any */as never;'],
    ['as never', 'const a = `\\\\\\ `; const value = input as never; const b = `x`;'],
  ])('reports [%s] on %s', async (name, line) => {
    const actual = await check(`${line}\n`);
    expect(actual).toContain(`1: ${line}  [${name}]`);
  });

  it.each([
    'const isTarget = (value:unknown ) :value  is Target => {',
    'const parsed:unknown  =JSON.parse(text);',
    "const loaded:unknown  =await import('./value.ts');",
    'const messageOf = ( reason :unknown ): string => {',
    'run().catch( async( err :unknown ) => {',
  ])('allows the carve-out spaced as in %s', async (line) => {
    const actual = await check(`${line}\n`);
    expect(actual).toBe('');
  });
});

describe('mentions rather than directives', () => {
  it.each([
    ['a line comment naming a disable', 'const value = 1; // an `eslint-disable-next-line` here would be wrong\n'],
    ['prose naming ts-ignore', 'const value = 1; // never reach for `@ts-ignore`\n'],
    ['prose naming a coverage ignore', 'const value = 1; // a `v8 ignore` would hide the branch\n'],
    [
      'a banned pattern inside a multiline template',
      'const fixture = [\n  `function load(value: unknown) {`,\n  `  return value;`,\n].join("");\n',
    ],
    [
      'a banned pattern inside a block comment',
      '/**\n * Never write `value: unknown` outside a guard.\n */\nconst value = 1;\n',
    ],
    ['a banned pattern inside a second block comment', '/* one */\n/* input as never */\nconst value = 1;\n'],
    ['an expression quoted in a block comment', '/* `${input as never}` */\nconst value = 1;\n'],
    [
      'a directive inside a string literal',
      "const fixture = '// eslint-disable-next-line no-console';\n",
    ],
    [
      'a directive inside a multiline template',
      'const fixture = `\n// @ts-ignore\nconst value = 1;\n`;\n',
    ],
    ['a directive inside a one-line template', 'const fixture = `// @ts-ignore`;\n'],
    ['a pattern inside a double-quoted string', 'const fixture = "input as never";\n'],
    ['a pattern after an escaped quote', "const fixture = 'it\\' as never';\n"],
    ['a pattern inside a line comment', 'const value = 1; // never write input as never\n'],
    ['a directive on a later line of a block comment', '/**\n * // eslint-disable-next-line\n */\nconst value = 1;\n'],
  ])('says nothing about %s', async (_label, source) => {
    const actual = await check(source);
    expect(actual).toBe('');
  });

  it('still reports the same directive written as one', async () => {
    const actual = await check('// eslint-disable-next-line no-console\nconsole.log(1);\n');

    expect(actual)
      .toContain('[eslint-disable]');
  });
});

describe('single-file components', () => {
  it('reads the script block of a .vue file', async () => {
    const source = [
      '<script setup lang="ts">',
      'const value = input as never;',
      'const options: unknown = load();',
      '</script>',
      '',
      '<template>',
      '  <p>{{ value }}</p>',
      '</template>',
      '',
    ].join('\n');
    const report = await checkFile('App.vue', source);

    expect(report).toContain('2: const value = input as never;');
    expect(report).toContain('3: const options: unknown = load();');
  });

  it('reads the script block of a .svelte file', async () => {
    const source = [
      '<script lang="ts">',
      '  let value = input as never;',
      '</script>',
      '',
      '<p>{value}</p>',
      '',
    ].join('\n');
    const report = await checkFile('Page.svelte', source);

    expect(report).toContain('2: let value = input as never;');
  });

  it('reads a script block on one line', async () => {
    const source = '<script lang="ts">let value = input as never</script>\n';
    const report = await checkFile('Page.svelte', source);

    expect(report).toContain('[as never]');
  });

  it('never reads the template or the styles as if they were TypeScript', async () => {
    const source = [
      '<script setup lang="ts">',
      "const heading = 'Banned shapes';",
      '</script>',
      '',
      '<template>',
      '  <h2>{{ heading }}</h2>',
      '  <pre>const value = input as never;</pre>',
      '  <pre>const options: unknown = load();</pre>',
      '  <ul>',
      '    <li v-for="item in [1]" :key="item">{{ item }}</li>',
      '  </ul>',
      '</template>',
      '',
      '<style scoped>',
      '.a { color: red; }',
      '</style>',
      '',
    ].join('\n');
    const actual = await checkFile('Docs.vue', source);
    expect(actual).toBe('');
  });
});

describe('an Astro component', () => {
  it.each([
    [
      'its frontmatter',
      '---\nconst a = b as never;\n---\n<p>{a}</p>\n',
      '2: const a = b as never;',
    ],
    [
      'frontmatter below a blank line',
      '\n---\nconst a = b as never;\n---\n',
      '3: const a = b as never;',
    ],
    [
      'an expression',
      '---\nconst a = 1;\n---\n<p>{a as never}</p>\n',
      '4: <p>{a as never}</p>',
    ],
    [
      'an expression with no frontmatter',
      '<p>{a as never}</p>\n',
      '1: <p>{a as never}</p>',
    ],
    [
      'an attribute',
      '<Card\n  size={a as never}\n/>\n',
      '2: size={a as never}',
    ],
    [
      'an expression after an apostrophe',
      "<p>Don't {a as never}</p>\n",
      '1: <p>',
    ],
    [
      'markup nested in an expression',
      '<ul>\n{list.map((item) => {\n  return <li {...{ a: { b: { c: { d: item as never } } } }} />;\n})}\n</ul>\n',
      '3: return',
    ],
    [
      'what follows a brace in a string',
      "<p>{'}' + (a as never)}</p>\n",
      '1: <p>',
    ],
    [
      'what follows a brace in a template',
      '<p>{`}` + (a as never)}</p>\n',
      '1: <p>',
    ],
    [
      'what follows a brace in a comment',
      '<p>{/* } */ a as never}</p>\n',
      '1: <p>',
    ],
    [
      'an expression after one that is closed',
      '<p>{a}</p>\n<p>{b as never}</p>\n',
      '2: <p>{b as never}</p>',
    ],
    [
      'an expression right after another',
      '<p>{a}{b as never}</p>\n',
      '1: <p>{a}{b as never}</p>',
    ],
    [
      'an expression after one that names a comment',
      "<p>{'<!--'}</p>\n<p>{b as never}</p>\n<!-- -->\n",
      '2: <p>',
    ],
    [
      'an expression that never closes',
      '<p>{a as never\n',
      '1: <p>{a as never',
    ],
    [
      'a client script',
      '<script>\nconst a = b as never;\n</script>\n',
      '2: const a = b as never;',
    ],
    [
      'a client script in capitals',
      '<SCRIPT>\nconst a = b as never;\n</SCRIPT>\n',
      '2: const a = b as never;',
    ],
    [
      'an expression after a comment',
      '<!-- a -->\n<p>{a as never}</p>\n',
      '2: <p>{a as never}</p>',
    ],
    [
      'a directive in an expression',
      '<p>{/* eslint-disable */ a}</p>\n',
      '[eslint-disable]',
    ],
  ])('is read in %s', async (_part, source, hit) => {
    const report = await checkFile('Page.astro', source);

    expect(report).toContain(hit);
  });

  it.each([
    ['prose', '---\nconst a = 1;\n---\n<p>Fresh as never before</p>\n'],
    ['prose after an expression', '<p>{a} as never before</p>\n'],
    ['a quoted attribute', '<p title="{ as never">x as never</p>\n'],
    ['a comment', '<!-- { a as never } -->\n'],
    ['a script in a comment', '<!-- <script>const a = b as never;</script> -->\n'],
    ['a style', '<style>\n.a { content: x as never; }\n</style>\n'],
    ['a dashed rule in the markup', '<p>a</p>\n---\nconst a = b as never;\n---\n'],
  ])('is not read in %s', async (_part, source) => {
    const report = await checkFile('Page.astro', source);

    expect(report).toBe('');
  });
});

describe('its arguments', () => {
  const run = (...paths: string[]): string => {
    const absolute = paths
      .map((path) => {
        return join(cwd, path);
      });

    return reportOf(absolute);
  };

  beforeEach(async () => {
    await mkdir(join(cwd, 'src/nested/node_modules/pkg'), { recursive: true });
    await mkdir(join(cwd, 'src/.cache'), { recursive: true });
    await writeFile(join(cwd, 'src/clean.ts'), 'export const clean = 1;\n', 'utf8');
    await writeFile(join(cwd, 'src/nested/deep.tsx'), 'export const deep = input as never;\n', 'utf8');
    await writeFile(join(cwd, 'src/nested/node_modules/pkg/index.ts'), 'export const a = b as never;\n', 'utf8');
    await writeFile(join(cwd, 'src/.cache/cached.ts'), 'export const a = b as never;\n', 'utf8');
    await writeFile(join(cwd, 'src/notes.md'), 'x as never\n', 'utf8');
  });

  it('walks a directory for the scanned extensions, past node_modules and dot-directories', () => {
    const report = run('src');

    expect(report).toContain(join('src', 'nested', 'deep.tsx'));
    expect(report).not.toContain('node_modules');
    expect(report).not.toContain('.cache');
    expect(report).not.toContain('notes.md');
  });

  it('checks a named file whatever directory it sits in', () => {
    const nestedReport = run(join('src', 'nested', 'node_modules', 'pkg', 'index.ts'));
    expect(nestedReport).toContain('[as never]');
    const cleanReport = run(join('src', 'clean.ts'));
    expect(cleanReport).toBe('');
  });

  it('passes a directory with nothing banned in it', async () => {
    await rm(join(cwd, 'src/nested/deep.tsx'));

    const actual = run('src');
    expect(actual).toBe('');
  });
});

describe('lines where `as` is not an assertion', () => {
  it.each([
    ['a namespace import', "import * as path from 'node:path';\n"],
    ['a named import alias', "import { join as joined } from 'node:path';\n"],
    ['a re-export alias', "export { value as never } from './value';\n"],
    ['an alias line in a list', '  value as never,\n'],
    ['a namespace re-export', "export * as never from './never';\n"],
    ['an import alias', "import { value as never } from './value';\n"],
    ['an indented import alias', "  import { value as never } from './value';\n"],
    ['a type re-export spaced any way', "  export  type  { Value as never } from './value';\n"],
    ['an alias line with trailing space', '  value as never, \n'],
    ['an unindented alias line with no comma', 'value as never\n'],
    ['a type alias line spaced before the name', '  type  Value as never\n'],
    ['an alias line spaced before its as', '  value  as never\n'],
  ])('says nothing about %s', async (_label, source) => {
    const actual = await check(source);
    expect(actual).toBe('');
  });
});

describe('block comments', () => {
  it('reports a directive written as a block comment', async () => {
    const actual = await check('/* eslint-disable no-console */\nconsole.log(1);\n');
    expect(actual).toContain('1: /* eslint-disable no-console */  [eslint-disable]');
  });

  it('reports each hit on its own line, and only there', async () => {
    const source = '/* eslint-disable no-console */\nconsole.log(1);\nconst value = input as never;\n';
    const actual = await check(source);
    const expected = ':\n  1: /* eslint-disable no-console */  [eslint-disable]\n'
      + '  3: const value = input as never;  [as never]\n';
    expect(actual).toContain(expected);
  });

  it('reads a directive only on the first line of a block comment', async () => {
    const actual = await check('/**\n// eslint-disable-next-line\n */\nconst value = 1;\n');
    expect(actual).toBe('');
  });

  it.each([
    [
      'one line',
      'const a = `x ${input as unknown as string} y`;\n',
      1,
    ],
    [
      'a wrapped expression',
      'const a = `x ${\n  input as unknown as string\n}`;\n',
      2,
    ],
    [
      'a block',
      'const a = `${list.map((x) => { return x as unknown as A; })}`;\n',
      1,
    ],
    [
      'a nested block',
      'const a = `${f(() => { return { a: x as unknown as A }; })}`;\n',
      1,
    ],
    [
      'a template inside the expression',
      'const a = `x ${b ? `y ${c}` : (z as unknown as A)} w`;\n',
      1,
    ],
    [
      'an expression of that template',
      'const a = `x ${b ? `y ${z as unknown as A}` : ""} w`;\n',
      1,
    ],
    [
      'a template inside the deepest block',
      'const a = `${f({ b: { c: { d: `x` } } }) as unknown as A}`;\n',
      1,
    ],
    [
      'a second expression',
      'const a = `$ ${b} $${z as unknown as A}`;\n',
      1,
    ],
  ])('reads the expression of a template literal on %s', async (_label, source, line) => {
    const actual = await check(source);
    expect(actual).toContain(`\n  ${String(line)}: `);
    expect(actual).toContain('[as unknown as]');
  });

  it.each([
    ['its text beside an expression', 'const a = `${b} as unknown as ${c}`;\n'],
    ['an escaped expression', 'const a = `\\${b as unknown as c}`;\n'],
    ['the text of a template inside an expression', 'const a = `x ${b ? `as unknown as ${c}` : d} as never`;\n'],
    ['a string inside an expression', 'const a = `${f("as unknown as")}`;\n'],
    ['a comment inside an expression', 'const a = `${/* as unknown as */ b}`;\n'],
  ])('says nothing about %s in a template literal', async (_label, source) => {
    const actual = await check(source);
    expect(actual).toBe('');
  });

  it('lets a template literal own a comment opener inside it', async () => {
    const actual = await check('const glob = `src/*`;\nconst value = input as never;\nconst end = 1; // */\n');
    expect(actual).toContain('2: const value = input as never;');
  });

  it('reports a coverage ignore on the first line of a block comment', async () => {
    const actual = await check('/* v8 ignore next 3 -- unreachable\n * by type\n */\nconst value = 1;\n');
    expect(actual).toContain('1: /* v8 ignore next 3 -- unreachable  [coverage ignore]');
  });
});

describe('the patterns a project adds', () => {
  it('does not read the `$` of a template expression as code', async () => {
    const scan: BannedScan = {
      ...STRICT,
      patterns: [
        {
          name: 'jQuery',
          re: /\$/,
        },
      ],
    };
    const template = await checkFile('template.ts', 'const a = `${b}`;\n', scan);
    const call = await checkFile('call.ts', "const a = $('b');\n", scan);

    expect(template).toBe('');
    expect(call).toContain('[jQuery]');
  });

  it('allows a shape that starts on the line of the hit, not past its end', async () => {
    const scan: BannedScan = {
      ...STRICT,
      patterns: [
        {
          name: 'fetch with no catch',
          re: /\bfetch\(/,
          allowed: [/\s?\.catch\(/],
        },
      ],
    };
    const sameLine = await checkFile('same.ts', 'fetch(url).catch(report);\n', scan);
    const nextLine = await checkFile('next.ts', 'fetch(url)\n.catch(report);\n', scan);

    expect(sameLine).toBe('');
    expect(nextLine).toContain('1: fetch(url)  [fetch with no catch]');
  });
});

describe('the floor and the skips', () => {
  it('lets the relaxed floor keep what only strict bans', async () => {
    const scan: BannedScan = {
      ...STRICT,
      patterns: FLOORS.relaxed,
    };
    const actual = await checkFile('relaxed.ts', 'const value = input as never;\n', scan);
    expect(actual).toBe('');
  });

  it('bans a coverage ignore on the relaxed floor too', async () => {
    const scan: BannedScan = {
      ...STRICT,
      patterns: FLOORS.relaxed,
    };
    const actual = await checkFile('relaxed.ts', '/* c8 ignore next */\nconst value = 1;\n', scan);
    expect(actual).toContain('[coverage ignore]');
  });

  it('skips a path under scripts, given absolute or relative', async () => {
    await mkdir(join(cwd, 'scripts'));
    const absolute = await checkFile('scripts/tool.ts', 'const value = input as never;\n');
    expect(absolute).toBe('');

    const relative = reportOf(['scripts/missing.ts']);
    expect(relative).toBe('');
  });

  it('skips a path under scripts written with backslashes', async () => {
    const actual = await checkFile('src\\scripts\\tool.ts', 'const value = input as never;\n');
    expect(actual).toBe('');
  });

  it('skips a file it cannot read and a file that is not a script', async () => {
    const missing = reportOf([join(cwd, 'missing.ts')]);
    expect(missing).toBe('');

    const notes = await checkFile('notes.md', 'const value = input as never;\n');
    expect(notes).toBe('');
    const tsv = await checkFile('data.tsv', 'const value = input as never;\n');
    expect(tsv).toBe('');
  });

  it.each(['module.mts', 'shim.vue.ts'])('reads %s as TypeScript', async (name) => {
    const actual = await checkFile(name, 'const value = input as never;\n');
    expect(actual).toContain('1: const value = input as never;  [as never]');
  });

  it('skips a path under any of several fragments', async () => {
    await mkdir(join(cwd, 'scripts'));
    const scan: BannedScan = {
      ...STRICT,
      skipped: ['/generated/', ...BASE_SKIPPED],
    };
    const actual = await checkFile('scripts/tool.ts', 'const value = input as never;\n', scan);
    expect(actual).toBe('');
  });

  it('reads a relative path from the working directory, and skips it under scripts', async () => {
    await mkdir(join(cwd, 'scripts'));
    await mkdir(join(cwd, 'src'));
    await writeFile(join(cwd, 'scripts/tool.ts'), 'const value = input as never;\n', 'utf8');
    await writeFile(join(cwd, 'src/tool.ts'), 'const value = input as never;\n', 'utf8');
    const previous = process.cwd();
    process.chdir(cwd);

    try {
      const skipped = reportOf(['scripts/tool.ts']);
      expect(skipped).toBe('');
      const checked = reportOf(['src/tool.ts']);
      expect(checked).toContain('Banned pattern in src/tool.ts');
    }
    finally {
      process.chdir(previous);
    }
  });

  it('prints the fix hint once after the reports', async () => {
    const actual = await check('const value = input as never;\n');
    expect(actual).toMatch(/\[as never\]\n\[ERROR\] Fix the source: build the real type, from its owner\.\s*$/u);
  });
});
