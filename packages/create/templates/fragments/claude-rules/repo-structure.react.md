---
paths:
  - "src/**/*.{ts,tsx}"
  - "tsconfig.json"
  - "vite.config.ts"
---

# Repository Structure

Use this rule when adding, moving, renaming, or importing a source file.

Filename case, folder case and the `use*` prefix are enforced by `check-file` in
`eslint.config.ts`. They are not restated here, because a prose copy of a lint rule is the part that
rots. This file carries placement and direction, which no rule can see.

A spec takes the name of the file it tests, whatever case that is. The naming rule deliberately
carries no glob for a spec: it mirrors a subject that is already policed, and a `.ts` spec of a
component judged by the rule meant for a module could satisfy neither. Match the file you are
testing.

## Layout

```
src/
  config/         constants and env access
  typings/        ambient .d.ts only
  assets/  styles/
  components/
    ui/           primitives, reusable by nature
    features/     reusable domain features
  lib/
    store/        cross-cutting state
    utils/        pure *Utils.ts helpers, no domain type in the signature
    services/     domain logic, may never touch HTTP
    providers/    context providers
    hooks/        cross-cutting hooks
    apis/         endpoint definitions and schemas
  pages/<kebab>/  {Name}Page.tsx and its private slots
  router/router.tsx  ROUTES, the one list of pages the header and the router read
  root.tsx  routes.ts  routes/<kebab>/{Name}Route.tsx  framework mode's shell, route table and route modules <!-- when react-router-framework -->
  main.tsx  App.tsx  the entry and the shell <!-- when no-react-router-framework -->
  routes/         __root.tsx, index.tsx and <kebab>/index.tsx, the route files TanStack Router reads <!-- when tanstack-router -->
  index.css       the global stylesheet
  i18n/           the languages and their messages
```

## Placement

- **Closest to its consumer.** A helper used by one page lives in that page's `utils/`; it moves to
  `lib/utils/` the moment a second page needs it, not before and not after.
- A hook only one page reads sits in that page in a directory named for it, with its suite:
  `pages/contact/use-contact-form/useContactForm.ts`.
- A component reusable by nature belongs in `components/ui/` even with one consumer today. A
  component bound to its parent's data belongs in that parent's `partials/`, and you should be able
  to justify each one in a sentence.
- `partials/` is a private slot inside a page or feature folder. Never nest one inside another.
- A type or a literal constant used by one component lives in that component's file. Move to a
  sibling `constants.ts` or `types.ts` once there are several, or one config object with more than
  a handful of fields.
- `lib/utils/` takes a helper with no domain type in its signature. Anything with a domain type in
  it is a service.
- `services/` is domain logic and may never import from `apis/`. `apis/` is the only layer that
  knows about HTTP.

## Direction

Imports run one way: `pages → components → store → utils / services / hooks / providers → config`.

- `config/*` imports only sibling config, assets, and third-party modules.
- `utils/*`, `services/*`, `hooks/*` and `providers/*` do not import from `pages/`, `components/`
  or `store/`.
- `StoreProvider` alone reads `store/` from `providers/`: it makes one store per mounted app, since every visitor of a server would share a store in a module. <!-- when store -->
- `store/*` does not import from `pages/` or `components/`.
- `components/*` does not import from `pages/`.
- `router/*` imports pages and config. The header links every page `ROUTES` lists, the one import
  into `router/` from below it.
- One page domain does not import from another. Lift the shared part instead.
- `tsconfig.json` is canonical for path aliases. Use the configured ones; never invent a shorthand
  and never write a `src/` prefix.
- Inside `components/` and `pages/`, same-top-level siblings use relative imports.
