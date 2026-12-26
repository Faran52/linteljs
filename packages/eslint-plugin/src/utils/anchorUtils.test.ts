import { sourceCodeFrom } from '@mocks/sourceCodeFrom';
import tseslint from 'typescript-eslint';
import {
  describe,
  expect,
  it,
} from 'vitest';

import { topAnchorOf } from './anchorUtils.ts';

interface Marked {
  isUnderHeader: boolean;
  // The code with `|` where the anchor is.
  marked: string;
}

const anchored = (code: string, type = 'VariableDeclaration'): Marked => {
  const { sourceCode, firstNode } = sourceCodeFrom(code, tseslint.parser);
  const first = firstNode(type);
  const { position, isUnderHeader } = topAnchorOf(sourceCode, first);

  const result: Marked = {
    isUnderHeader,
    marked: `${code.slice(0, position)}|${code.slice(position)}`,
  };

  return result;
};

describe('topAnchorOf', () => {
  it('is the start of a statement with nothing above it', () => {
    const anchor = anchored('const a = 1;');

    expect(anchor).toEqual({
      isUnderHeader: false,
      marked: '|const a = 1;',
    });
  });

  it.each([
    '// @ts-expect-error: no types',
    '// see @ts-nocheck',
    '// eslint-disable-next-line no-console',
    '// the / <div>',
    '// copyright line of the footer',
    '/** Reads the queue. */',
    '// wait! this one is read twice',
  ])('is above a comment of the statement: %s', (comment) => {
    const anchor = anchored(`${comment}\nconst a = 1;`);

    expect(anchor).toEqual({
      isUnderHeader: false,
      marked: `|${comment}\nconst a = 1;`,
    });
  });

  it.each([
    '#!/usr/bin/env node',
    '// @ts-check',
    '/// <reference lib="dom" />',
    '/* eslint-disable no-console */',
    '/*eslint-disable*/',
    '/** @jsxImportSource preact */',
    '/*! widget 1.0.0 */',
    '/** @license MIT */',
    '// SPDX-License-Identifier: MIT',
    '// Copyright 2026 Ada\n// All rights reserved.',
    '/* the queue */\n// Copyright 2026 Ada\n// All rights reserved.',
  ])('is below what heads the file: %s', (header) => {
    const anchor = anchored(`${header}\nconst a = 1;`);

    expect(anchor).toEqual({
      isUnderHeader: true,
      marked: `${header}\n|const a = 1;`,
    });
  });

  it('ends a licence at the first comment that is not one of its lines', () => {
    const anchor = anchored('// Copyright 2026 Ada\n/* the first */\nconst a = 1;');

    expect(anchor.marked).toBe('// Copyright 2026 Ada\n|/* the first */\nconst a = 1;');
  });

  it.each([
    '\n\n',
    '\n  \n',
    '\r\n\r\n',
  ])('is below a comment set apart by %j', (gap) => {
    const anchor = anchored(`// about the file${gap}// about a\nconst a = 1;`);

    expect(anchor).toEqual({
      isUnderHeader: false,
      marked: `// about the file${gap}|// about a\nconst a = 1;`,
    });
  });

  it('is below a note behind the directive', () => {
    const anchor = anchored("'use client'; // for the form\nconst a = 1;");

    expect(anchor).toEqual({
      isUnderHeader: true,
      marked: "'use client'; // for the form\n|const a = 1;",
    });
  });

  it('is above a comment on the line below the directive', () => {
    const anchor = anchored("'use client';\n// about a\nconst a = 1;");

    expect(anchor.marked).toBe("'use client';\n|// about a\nconst a = 1;");
  });

  it('is above a decorator written before the export', () => {
    const anchor = anchored('@Component({})\nexport class Widget {}', 'ExportNamedDeclaration');

    expect(anchor.marked).toBe('|@Component({})\nexport class Widget {}');
  });

  it('is the start of an export with no decorator', () => {
    const plain = anchored('export class Widget {}', 'ExportNamedDeclaration');
    const list = anchored('export {};', 'ExportNamedDeclaration');

    expect(plain.marked).toBe('|export class Widget {}');
    expect(list.marked).toBe('|export {};');
  });
});
