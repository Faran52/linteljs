const MANIFEST = {
  name: 'shop',
  private: true,
  version: '0.3.0',
  type: 'module',
  scripts: {
    dev: 'vite --port 4100',
    build: 'tsc -b && vite build',
    lint: 'eslint .',
    preview: 'vite preview',
    test: 'vitest run',
  },
  dependencies: {
    'react': '^19.2.0',
    'react-dom': '^19.2.0',
  },
  devDependencies: {
    '@eslint/js': '^9.39.0',
    '@testing-library/dom': '^10.4.0',
    '@testing-library/react': '^16.3.0',
    '@types/react': '^19.2.0',
    '@types/react-dom': '^19.2.0',
    '@vitejs/plugin-react': '^6.0.0',
    'eslint': '^9.39.0',
    'eslint-plugin-react-hooks': '^7.0.0',
    'globals': '^16.5.0',
    'jsdom': '^27.0.0',
    'typescript': '~5.9.3',
    'typescript-eslint': '^8.46.0',
    'vite': '^8.0.0',
    'vitest': '^4.0.0',
  },
};

const APP_OPTIONS = {
  compilerOptions: {
    target: 'ES2022',
    lib: [
      'ES2022',
      'DOM',
      'DOM.Iterable',
    ],
    module: 'ESNext',
    moduleResolution: 'bundler',
    jsx: 'react-jsx',
    noEmit: true,
    strict: true,
    skipLibCheck: true,
  },
  include: ['src'],
};

// A small app as `npm create vite` wrote one before Vite 8.1, with a suite of its own: nothing here is linteljs's.
export const EXISTING_PROJECT: Readonly<Record<string, string>> = {
  '.gitignore': 'node_modules\ndist\n*.local\n',
  'package.json': `${JSON.stringify(MANIFEST, null, 2)}\n`,
  'tsconfig.json': `${JSON.stringify({
    files: [],
    references: [{ path: './tsconfig.app.json' }],
  }, null, 2)}\n`,
  'tsconfig.app.json': `${JSON.stringify(APP_OPTIONS, null, 2)}\n`,
  'index.html': `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Shop</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`,
  'vite.config.ts': `import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
})
`,
  'vitest.config.ts': `import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: { environment: 'jsdom', globals: true },
})
`,
  'eslint.config.js': `import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  { languageOptions: { globals: globals.browser } },
)
`,
  'src/index.css': `body {
  margin: 0;
  font-family: system-ui, sans-serif;
}
`,
  'src/main.tsx': `import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'

const root = document.querySelector('#root')

if (root !== null) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
`,
  'src/App.tsx': `import { useState } from 'react'

export const App = () => {
  const [count, setCount] = useState(0)

  const add = () => {
    setCount((current) => current + 1)
  }

  return (
    <main>
      <h1>Shop</h1>
      <button type="button" onClick={add}>{count} in the basket</button>
    </main>
  )
}
`,
  'src/App.test.tsx': `import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { App } from './App'

it('counts what goes in the basket', () => {
  render(<App />)

  const button = screen.getByRole('button')

  fireEvent.click(button)

  expect(button.textContent).toBe('1 in the basket')
})
`,
  // Outside the project's tsconfig, which builds `src` alone.
  'tests/heading.test.tsx': `import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { App } from '../src/App'

it('names the shop', () => {
  render(<App />)

  const heading = screen.getByRole('heading')

  expect(heading.textContent).toBe('Shop')
})
`,
};

const { 'tsconfig.app.json': APP_CONFIG = '', ...SHARED } = EXISTING_PROJECT;

const BUILT_MANIFEST = {
  ...MANIFEST,
  scripts: {
    ...MANIFEST.scripts,
    prepare: 'husky install',
  },
  devDependencies: {
    ...MANIFEST.devDependencies,
    husky: '^8.0.3',
  },
};

// The same app with one tsconfig.json, which holds its files and its build runs `tsc -b` on, and the hooks of Husky 8.
export const BUILT_PROJECT: Readonly<Record<string, string>> = {
  ...SHARED,
  'package.json': `${JSON.stringify(BUILT_MANIFEST, null, 2)}\n`,
  'tsconfig.json': APP_CONFIG,
  '.husky/pre-commit': '#!/usr/bin/env sh\n. "$(dirname -- "$0")/_/husky.sh"\n\nnpm test\n',
};
