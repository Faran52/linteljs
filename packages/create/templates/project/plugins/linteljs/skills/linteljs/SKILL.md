---
name: linteljs
description: This project's LintelJS rules for file placement, types, framework state and tests. Use before adding, moving, renaming or editing any source file, state, test, mock or test setup.
---

# LintelJS

Read the reference for a change before making it:

- Adding, moving, renaming or importing a file: `references/repo-structure.<framework>.md`.
- Editing typed source: `references/type-standards.md`, and `references/type-standards-zod.md` when it exists
  and the change touches schemas or API code.
- Changing state: each framework state reference in `references/`.
- Editing tests, mocks or test setup: `references/testing.<framework>.md`.

`<framework>` is the project's own, `package` for a library: the `AGENTS.md` in the project's directory names its files.

The gate, the git bans and the commit rules are in the root `AGENTS.md`.
