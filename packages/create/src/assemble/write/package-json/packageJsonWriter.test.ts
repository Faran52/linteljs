import { expect, it } from 'vitest';

import { type Share } from '../../utils/shareUtils';

import { packageJsonWriter } from './packageJsonWriter';

const VERSIONS = {
  react: '^19.0.0',
  vite: '^8.0.0',
  zod: '^4.0.0',
};

const textOf = (share: Share): string => {
  return packageJsonWriter(share, VERSIONS, 'npm', false);
};

const serializedOf = (manifest: Share): string => {
  return `${JSON.stringify(manifest, null, 2)}\n`;
};

it('writes the token as the name, the package fields unfolded and empty sections out', () => {
  const text = textOf({
    package: {
      type: 'module',
      private: true,
    },
    devDependencies: [],
  });

  const expected = serializedOf({
    name: 'linteljs-project-name',
    type: 'module',
    private: true,
  });

  expect(text).toBe(expected);
});

it('gives each dependency its version, sorted by name', () => {
  const text = packageJsonWriter({
    dependencies: ['zod', 'react'],
    devDependencies: ['vite'],
  }, VERSIONS, 'pnpm', false);
  const manifest = {
    name: 'linteljs-project-name',
    dependencies: {
      react: '^19.0.0',
      zod: '^4.0.0',
    },
    devDependencies: { vite: '^8.0.0' },
  };
  const expected = serializedOf(manifest);

  expect(text).toBe(expected);
});

it('throws naming a dependency with no version', () => {
  const writing = (): string => {
    return packageJsonWriter({ devDependencies: ['vite', 'qs'] }, VERSIONS, 'pnpm', false);
  };

  expect(writing).toThrow('qs has no version');
});

it('writes a string script whole and joins a list script\'s commands in order', () => {
  const text = textOf({
    scripts: {
      dev: 'vite',
      prepare: ['husky', 'msw init'],
    },
  });

  const expected = serializedOf({
    name: 'linteljs-project-name',
    scripts: {
      dev: 'vite',
      prepare: 'husky && msw init',
    },
  });

  expect(text).toBe(expected);
});

it('writes the install script as postinstall on yarn, which never runs prepare', () => {
  const text = packageJsonWriter({ scripts: { prepare: ['husky', 'nuxt prepare'] } }, VERSIONS, 'yarn', false);
  const expected = serializedOf({
    name: 'linteljs-project-name',
    scripts: { postinstall: 'husky && nuxt prepare' },
  });

  expect(text).toBe(expected);
});

it.each([
  ['a number', 1],
  ['a list holding a number', ['vite', 1]],
])('refuses a script that is %s, neither a string nor a list of strings', (_, dev) => {
  const writing = (): string => {
    return packageJsonWriter({ scripts: { dev } }, VERSIONS, 'pnpm', false);
  };

  expect(writing).toThrow('script dev must be a string or a list of strings');
});

it('writes check from the gate through the manager, skipping a gate name the project lacks', () => {
  const text = textOf({
    scripts: {
      typecheck: 'tsc --noEmit',
      lint: 'eslint .',
    },
    gate: [
      'lint',
      'lint:css',
      'typecheck',
    ],
  });

  const expected = serializedOf({
    name: 'linteljs-project-name',
    scripts: {
      typecheck: 'tsc --noEmit',
      lint: 'eslint .',
      check: 'npm run lint && npm run typecheck',
    },
  });

  expect(text).toBe(expected);
});

it('writes no check when the project has none of the gate', () => {
  const text = textOf({
    scripts: { dev: 'vite' },
    gate: ['lint'],
  });

  const expected = serializedOf({
    name: 'linteljs-project-name',
    scripts: { dev: 'vite' },
  });

  expect(text).toBe(expected);
});

it('leaves every other share key out', () => {
  const text = textOf({
    $schema: '../share.schema.json',
    layers: ['shared'],
    place: { lib: 'src/lib' },
    allowBuilds: ['sharp'],
  });

  const expected = serializedOf({ name: 'linteljs-project-name' });

  expect(text).toBe(expected);
});

it('references the workspace catalog for each dependency when catalogued', () => {
  const text = packageJsonWriter({
    dependencies: ['zod', 'react'],
    devDependencies: ['vite'],
  }, VERSIONS, 'pnpm', true);
  const manifest = {
    name: 'linteljs-project-name',
    dependencies: {
      react: 'catalog:',
      zod: 'catalog:',
    },
    devDependencies: { vite: 'catalog:' },
  };
  const expected = serializedOf(manifest);

  expect(text).toBe(expected);
});

it('writes a range the share pins over the shared one, catalogued or not', () => {
  const share = {
    dependencies: ['react', 'zod'],
    versions: { react: '18.0.0' },
  };
  const single = packageJsonWriter(share, VERSIONS, 'pnpm', false);
  const catalogued = packageJsonWriter(share, VERSIONS, 'pnpm', true);
  const expectedSingle = serializedOf({
    name: 'linteljs-project-name',
    dependencies: {
      react: '18.0.0',
      zod: '^4.0.0',
    },
  });
  const expectedCatalogued = serializedOf({
    name: 'linteljs-project-name',
    dependencies: {
      react: '18.0.0',
      zod: 'catalog:',
    },
  });

  expect(single).toBe(expectedSingle);
  expect(catalogued).toBe(expectedCatalogued);
});
