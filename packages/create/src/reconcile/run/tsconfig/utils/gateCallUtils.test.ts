import { expect, it } from 'vitest';

import { gateCallRewrite } from './gateCallUtils';

const SCRIPTS = { typecheck: 'tsc -p app.json' };

it.each([
  ['npm run typecheck && vite build', 'tsc -p app.json && vite build'],
  ['pnpm typecheck&&vite build', 'tsc -p app.json&&vite build'],
  ['rimraf dist; yarn run typecheck', 'rimraf dist; tsc -p app.json'],
  ['bun run --silent typecheck || true', 'tsc -p app.json || true'],
  ['node --run typecheck', 'tsc -p app.json'],
])('puts the text in the place of the call in %s', (script, text) => {
  const rewrite = gateCallRewrite(script, 'typecheck', SCRIPTS);

  expect(rewrite).toStrictEqual({
    text,
    isLeft: false,
  });
});

it.each([
  'run-p typecheck bundle',
  'npm-run-all --parallel "typecheck" bundle',
  'npm run typecheck -- --watch',
  'pnpm -r typecheck',
  'CI=1 npm run typecheck',
  'cd app && npm run typecheck',
  'concurrently "npm run typecheck" "vite"',
])('leaves %s, and says so', (script) => {
  const rewrite = gateCallRewrite(script, 'typecheck', SCRIPTS);

  expect(rewrite).toStrictEqual({
    text: script,
    isLeft: true,
  });
});

it.each([
  'vite build',
  'npm run typecheck:app',
  'run-s typecheck.app',
  'nuxt typecheck && nuxt build',
])('finds no call in %s', (script) => {
  const rewrite = gateCallRewrite(script, 'typecheck', SCRIPTS);

  expect(rewrite).toStrictEqual({
    text: script,
    isLeft: false,
  });
});

it.each<[string, string, Record<string, string>]>([
  [
    'a hook before it',
    'npm run typecheck',
    {
      ...SCRIPTS,
      pretypecheck: 'codegen',
    },
  ],
  [
    'a hook after it',
    'npm run typecheck',
    {
      ...SCRIPTS,
      posttypecheck: 'codegen',
    },
  ],
  [
    'a quote that holds a separator',
    'npm run typecheck',
    { typecheck: 'echo "a && b"' },
  ],
  [
    'a change of folder',
    'npm run typecheck',
    { typecheck: 'cd app && tsc' },
  ],
  [
    'another separator',
    'npm run typecheck',
    { typecheck: 'tsc || true' },
  ],
  [
    'a chain where the script has another separator',
    'a || npm run typecheck',
    { typecheck: 'codegen && tsc' },
  ],
])('leaves the call to a text with %s', (_, script, scripts) => {
  const { text, isLeft } = gateCallRewrite(script, 'typecheck', scripts);

  expect(text).toBe(script);
  expect(isLeft).toBe(true);
});

it('puts a chain into a chain, and nothing where the project has no text', () => {
  const { text } = gateCallRewrite('npm run typecheck && vite build', 'typecheck', { typecheck: 'codegen && tsc' });
  const { text: untold } = gateCallRewrite('npm run typecheck', 'typecheck', {});

  expect(text).toBe('codegen && tsc && vite build');
  expect(untold).toBe('npm run typecheck');
});
