import type { ImportGroups } from '../../utils/importUtils';

const REACT_GROUP = [
  '^react$',
  '^react-dom$',
  '^react/',
  '^react-',
  '^@react',
];

const PACKAGES_GROUP = [String.raw`^@?\w`];

// What every `buildGroups` order ends with: parents, siblings, side effects, stylesheets.
const RELATIVE_GROUPS = [
  [String.raw`^\.\.(?!/?$)`, String.raw`^\.\./?$`],
  [String.raw`^\./`],
  [String.raw`^(?!.*[.](?:css|json)$)[^.].*\u0000$`, String.raw`^[.].*\u0000$`],
  [String.raw`^.+\.s?css$`],
];

const NODE_GROUP = [
  '^node:',
  '^fs$',
  '^path$',
];

// The base layer's alias buckets, in the order `buildGroups` writes them.
const ALIAS_GROUPS = [
  [
    '^@config(?:/|$)',
    '^@typings(?:/|$)',
    '^@styles(?:/|$)',
  ],
  [
    '^@lib(?:/|$)',
    '^@store(?:/|$)',
    '^@services(?:/|$)',
    '^@providers(?:/|$)',
    '^@apis(?:/|$)',
    '^@utils(?:/|$)',
    '^@i18n(?:/|$)',
  ],
  [
    '^@hooks(?:/|$)',
    '^@composables(?:/|$)',
    '^@primitives(?:/|$)',
  ],
  [
    '^@ui(?:/|$)',
    '^@features(?:/|$)',
    '^@components(?:/|$)',
  ],
  ['^@mocks(?:/|$)'],
];

const VUE_GROUP = [
  '^vue$',
  '^vue-router$',
  '^pinia$',
  '^@vue/',
];

const SVELTE_GROUP = [
  '^svelte$',
  '^svelte/',
  '^@sveltejs/',
  String.raw`^\$app/`,
  '^#lib(?:/|$)',
];

const SOLID_GROUP = [
  '^solid-js$',
  '^solid-js/',
  '^@solidjs/',
];

export const PLAIN_GROUPS: ImportGroups = [
  NODE_GROUP,
  PACKAGES_GROUP,
  ...ALIAS_GROUPS,
  ...RELATIVE_GROUPS,
];

export const ANGULAR_GROUPS: ImportGroups = [
  NODE_GROUP,
  [
    '^@angular/',
    '^rxjs$',
    '^rxjs/',
  ],
  PACKAGES_GROUP,
  ...ALIAS_GROUPS,
  ...RELATIVE_GROUPS,
];

export const SVELTE_GROUPS: ImportGroups = [
  NODE_GROUP,
  SVELTE_GROUP,
  PACKAGES_GROUP,
  ...ALIAS_GROUPS,
  ...RELATIVE_GROUPS,
];

export const SOLID_GROUPS: ImportGroups = [
  NODE_GROUP,
  SOLID_GROUP,
  PACKAGES_GROUP,
  ...ALIAS_GROUPS,
  ...RELATIVE_GROUPS,
];

export const VUE_GROUPS: ImportGroups = [
  NODE_GROUP,
  VUE_GROUP,
  PACKAGES_GROUP,
  ...ALIAS_GROUPS,
  ...RELATIVE_GROUPS,
];

export const REACT_GROUPS: ImportGroups = [
  NODE_GROUP,
  REACT_GROUP,
  PACKAGES_GROUP,
  ...ALIAS_GROUPS,
  ...RELATIVE_GROUPS,
];

// For a file whose framework is the hosted one: a project imports from one of these at most.
export const HOSTED_GROUPS: ImportGroups = [
  NODE_GROUP,
  [
    ...REACT_GROUP,
    ...VUE_GROUP,
    ...SVELTE_GROUP,
    ...SOLID_GROUP,
  ],
  PACKAGES_GROUP,
  ...ALIAS_GROUPS,
  ...RELATIVE_GROUPS,
];

export const NEXT_GROUPS: ImportGroups = [
  NODE_GROUP,
  [
    ...REACT_GROUP,
    '^next$',
    '^next/',
  ],
  PACKAGES_GROUP,
  ...ALIAS_GROUPS,
  ...RELATIVE_GROUPS,
];

// Expo's `@/` alias, which the base layer does not know.
export const EXPO_GROUPS: ImportGroups = [
  NODE_GROUP,
  REACT_GROUP,
  PACKAGES_GROUP,
  ...ALIAS_GROUPS,
  ['^@(?:/|$)'],
  ...RELATIVE_GROUPS,
];

// The vite-react starter's `@router` alias, which the base layer does not know.
export const ROUTER_GROUPS: ImportGroups = [
  NODE_GROUP,
  REACT_GROUP,
  PACKAGES_GROUP,
  ...ALIAS_GROUPS,
  ['^@router(?:/|$)'],
  ...RELATIVE_GROUPS,
];

// The modules the stylex options read styles, tokens and StyleX's functions from.
export const STYLEX_PLAIN_DATA = [
  './*.styles',
  '@styles/tokens.stylex',
  '@stylexjs/stylex',
];

export const STYLEX_PURE_CALLS = ['./*.styles'];

export const CONTACT = 'src/lib/apis/contact/contactEndpoints.test.ts';

export const MOCKING_BASE = 'shared/contact-endpoints/contactEndpoints.test.ts';
