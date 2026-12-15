---
paths:
  - "**/*.{test,spec}.ts"
  - "__mocks__/**/*"
  - "vitest.config.ts"
---

# Testing Rules

Use these rules when touching tests, mocks, or test setup.

## Infrastructure

- Vitest in the `node` environment. There is no DOM: `document`, `window` and `localStorage` do not
  exist, and a module that needs them belongs in an application, not here. Tests colocate as
  `X.test.ts` beside their source.
- Vitest globals are available without import. Do not mix bare and imported styles in one file.
- The run has no setup file, since the starter has nothing to stub. The first global stub brings one:
  a `setupTests.ts` under `__mocks__/`, named in `setupFiles` in `vitest.config.ts`.
- Global mocks belong beside that setup file, registered from it, and exist
  for **determinism, not for gaps**: a fixed clock with `vi.useFakeTimers()`, a seeded random source.
- Test through the public entry where you can. `src/index.ts` is what a consumer imports, so a
  suite that reaches past it pins a path nobody else can see.
- A function that takes input from a consumer is tested at its edges: the empty value, the boundary,
  the value one past it, and the input its type admits but its contract refuses.
