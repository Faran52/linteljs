---
paths:
  - "e2e/**"
  - "playwright.config.ts"
---

# Playwright Rules

- End-to-end specs live in `e2e/` at the project's root, named `<subject>.e2e.ts`. Vitest does not collect that name,
  and a spec here never moves under `src/`.
- `playwright.config.ts` builds the app and serves the build, so a spec sees what a visitor gets. Run the `e2e`
  script; `check` leaves it out, since it needs a downloaded browser.
- Import `test` and `expect` from `@playwright/test`. Here its web-first matchers are the assertion:
  `await expect(locator).toBeVisible()`, never `expect(await locator.isVisible())`.
- Locate by role and accessible name, never by class or test id, so a spec holds under any styling.
- A spec covers a journey across pages. What one component does belongs in the suite beside it.
- Never wait a fixed time. An assertion retries until its timeout.
