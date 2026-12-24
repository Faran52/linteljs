import { expect, it } from 'vitest';

import {
  AGE_GATE,
  HEAD,
  PEER_EXTENSIONS,
} from './constants';
import { yarnrcWriter } from './yarnrcWriter';

const extensionOf = (name: string): string => {
  const extension = PEER_EXTENSIONS[name];

  if (extension === undefined) {
    throw new Error(`${name} has no extension`);
  }

  return extension;
};

it('writes the head and no age gate below the floor yarn first reads it at', () => {
  const text = yarnrcWriter([], '4.10.0');

  expect(text).toBe(`${HEAD}packageExtensions:\n`);
});

it('writes the age gate from the floor up', () => {
  const atFloor = yarnrcWriter([], '4.10.1');
  const above = yarnrcWriter([], '4.12.0');
  const expected = `${HEAD}${AGE_GATE}packageExtensions:\n`;

  expect(atFloor).toBe(expected);
  expect(above).toBe(expected);
});

it('extends each installed package once across every share, in install order, skipping the rest', () => {
  const text = yarnrcWriter([
    {
      dependencies: ['react'],
      devDependencies: ['@next/eslint-plugin-next', '@commitlint/cli'],
    },
    { devDependencies: ['@commitlint/cli', 'eslint'] },
  ], '4.0.0');

  const next = extensionOf('@next/eslint-plugin-next');
  const commitlint = extensionOf('@commitlint/cli');

  expect(text).toBe(`${HEAD}packageExtensions:\n${next}${commitlint}`);
});

it.each<[string, string[]]>([
  ['@commitlint/cli', ['@commitlint/cli', '@commitlint/load']],
  ['@tanstack/react-form', ['@tanstack/react-form']],
  ['@tanstack/angular-form', ['@tanstack/angular-form']],
  ['react-native-worklets', ['react-native-worklets']],
  ['expo', [
    '@expo/cli',
    '@expo/router-server',
    'expo-symbols',
    'babel-preset-expo',
    'babel-plugin-transform-flow-enums',
  ]],
  ['jest-expo', ['jest-expo', '@react-native/jest-preset']],
  ['react-native-css', ['react-native-css']],
  ['@tanstack/eslint-plugin-router', ['@tanstack/eslint-plugin-router']],
  ['nuxt', ['nuxt', '@nuxt/devtools']],
  ['@nuxt/test-utils', ['@nuxt/test-utils', 'vitest-environment-nuxt']],
  ['postcss-html', ['postcss-html']],
  ['@vue/test-utils', ['@vue/test-utils']],
  ['eslint-plugin-vuejs-accessibility', ['eslint-plugin-vuejs-accessibility']],
  ['angular-eslint', [
    '@napi-rs/wasm-runtime',
    '@angular-eslint/schematics',
    '@angular-eslint/utils',
    '@angular-eslint/eslint-plugin',
    '@angular-eslint/eslint-plugin-template',
    'angular-eslint',
  ]],
  ['@astrojs/react', ['@astrojs/react', '@astrojs/react-renderer']],
  ['@astrojs/check', ['@napi-rs/wasm-runtime', '@astrojs/language-server']],
  ['@next/eslint-plugin-next', ['@next/eslint-plugin-next']],
])('extends the packages %s installs that hide a missing peer', (installed, extended) => {
  const text = yarnrcWriter([{ devDependencies: [installed] }], '4.0.0');
  const names = [...text.matchAll(/^ {2}"(.+)@\*":$/gmu)]
    .map(([, name]) => {
      return name;
    });

  expect(names).toEqual(extended);
});
