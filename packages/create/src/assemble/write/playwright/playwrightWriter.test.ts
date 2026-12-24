import {
  describe,
  expect,
  it,
} from 'vitest';

import { playwrightWriter } from './playwrightWriter';

const CONFIG = `const BASE_URL = 'http://localhost:4173';
command: 'node --run build && node --run preview',
`;

const SPEC = "header.getByRole('link', { name: 'Contact' });\n";

describe('playwrightWriter', () => {
  it('serves through the script and the port the shell names', () => {
    const text = playwrightWriter('playwright.config.ts', CONFIG, {
      playwright: {
        script: 'start',
        port: 3000,
      },
    });

    expect(text).toBe(`const BASE_URL = 'http://localhost:3000';
command: 'node --run build && node --run start',
`);
  });

  it('looks for the control the header renders', () => {
    const text = playwrightWriter('e2e/home.e2e.ts', SPEC, { playwright: { navigation: 'button' } });

    expect(text).toBe("header.getByRole('button', { name: 'Contact' });\n");
  });

  it.each([
    ['playwright.config.ts', CONFIG],
    ['e2e/home.e2e.ts', SPEC],
  ])('leaves %s as written for a shell that differs in nothing', (path, template) => {
    const text = playwrightWriter(path, template, {});

    expect(text).toBe(template);
  });

  it('leaves every other file alone', () => {
    const text = playwrightWriter('src/main.ts', CONFIG, { playwright: { port: 3000 } });

    expect(text).toBe(CONFIG);
  });

  it.each([
    [
      'playwright.config.ts',
      { script: 'start' },
      'node --run preview',
    ],
    [
      'playwright.config.ts',
      { port: 3000 },
      'localhost:4173',
    ],
    [
      'e2e/home.e2e.ts',
      { navigation: 'button' },
      "getByRole('link', { name: 'Contact' })",
    ],
  ])('throws when %s has lost the anchor of %o', (path, playwright, anchor) => {
    const write = (): string => {
      return playwrightWriter(path, '', { playwright });
    };

    expect(write).toThrow(`${path} no longer contains the anchor: ${anchor}`);
  });
});
