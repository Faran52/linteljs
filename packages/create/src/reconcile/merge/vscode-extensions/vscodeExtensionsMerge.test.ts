import { expect, it } from 'vitest';

import { vscodeExtensionsMerge } from './vscodeExtensionsMerge';

const PATH = '.vscode/extensions.json';

const textOf = (config: object, indent: number | string = 2): string => {
  return `${JSON.stringify(config, null, indent)}\n`;
};

const TREE = textOf({ recommendations: ['dbaeumer.vscode-eslint', 'Vue.volar'] });

it('adds what the file lacks after its own, in its indent, and keeps the rest', () => {
  const world = textOf({
    recommendations: ['esbenp.prettier-vscode', 'vue.volar'],
    unwantedRecommendations: ['octref.vetur'],
  }, '\t');
  const merged = vscodeExtensionsMerge(world, TREE, PATH);
  const expected = textOf({
    recommendations: [
      'esbenp.prettier-vscode',
      'vue.volar',
      'dbaeumer.vscode-eslint',
    ],
    unwantedRecommendations: ['octref.vetur'],
  }, '\t');

  expect(merged).toBe(expected);
});

it('keeps an entry of the file that is no string', () => {
  const world = textOf({ recommendations: [1, 'vue.volar'], unwantedRecommendations: [null] });
  const merged = vscodeExtensionsMerge(world, TREE, PATH);
  const expected = textOf({
    recommendations: [
      1,
      'vue.volar',
      'dbaeumer.vscode-eslint',
    ],
    unwantedRecommendations: [null],
  });

  expect(merged).toBe(expected);
});

it('gives a file with no list one', () => {
  const merged = vscodeExtensionsMerge('{}', TREE, PATH);

  expect(merged).toBe(TREE);
});

it.each([
  [
    'lists the rest as unwanted',
    '{"recommendations":["vue.volar"],"unwantedRecommendations":["DBAEUMER.vscode-eslint"]}',
  ],
  ['holds a comment', '{\n  // ours\n  "recommendations": ["vue.volar"]\n}\n'],
])('keeps the bytes of a file that %s', (_, world) => {
  const merged = vscodeExtensionsMerge(world, TREE, PATH);

  expect(merged).toBe(world);
});
