---
paths:
  - "e2e/**"
---

# Maestro Rules

- Flows live in `e2e/` at the project's root, one journey a file, named in kebab-case with `.yaml`.
- Select by visible text or accessibility label, never by index or point.
- Wait with `extendedWaitUntil` or `assertVisible`, never a fixed time.
- The first tap after `launchApp` takes `retryTapIfNoChange: true`: a busy device can drop it.
- A flow's `appId` is `APP_ID` of `app.config.ts`: change both together.
- A flow covers a journey across screens. What one component does belongs in its Jest suite.
