import {
  ROUTER_GROUPS,
  STYLEX_PLAIN_DATA,
  STYLEX_PURE_CALLS,
} from '../constants';

import type { Parameter, Subject } from '../../utils/variantUtils';

const VITE_CONFIG_PARAMETERS: Readonly<Record<string, Parameter>> = {
  './router': { question: 'router' },
  './notFound': {
    question: 'router',
    files: {
      'react-router-framework': 'notFound.ts',
      'tanstack-router': 'notFound.ts',
      'tanstack-router-free': 'notFound.ts',
    },
  },
};

const HEADER_PLAIN_DATA = [
  ...STYLEX_PLAIN_DATA,
  'react-router',
  '@tanstack/react-router',
];

export const VITE_REACT_SUBJECTS: readonly Subject[] = [
  {
    shell: 'vite-react',
    path: 'src/components/features/app-header/AppHeader.tsx',
    base: 'vite-react/app-header/AppHeader.tsx',
    parameters: {
      './router': { question: 'router', default: 'react-routers' },
      './styling': { question: 'styling' },
    },
    groups: ROUTER_GROUPS,
    plainData: HEADER_PLAIN_DATA,
    pureCalls: STYLEX_PURE_CALLS,
    modules: {},
  },
  {
    shell: 'vite-react',
    path: 'src/pages/home/HomePage.tsx',
    base: 'vite-react/home-page/HomePage.tsx',
    parameters: {
      './store': { question: 'store', default: 'react-state' },
      './styling': { question: 'styling' },
    },
    groups: ROUTER_GROUPS,
    plainData: STYLEX_PLAIN_DATA,
    pureCalls: STYLEX_PURE_CALLS,
    modules: {},
  },
  {
    shell: 'vite-react',
    path: 'src/pages/home/HomePage.styles.ts',
    where: { styling: 'stylex' },
    base: 'shared/home-stylex/home.styles.ts',
    parameters: {
      './store': {
        question: 'store',
        files: { 'libraries': 'store.counter.ts', 'react-state': 'store.ts' },
      },
      './spread': { question: 'styling', files: { stylex: 'spread.props.ts' } },
    },
    groups: ROUTER_GROUPS,
    plainData: STYLEX_PLAIN_DATA,
    pureCalls: STYLEX_PURE_CALLS,
    modules: {},
  },
  {
    shell: 'vite-react',
    path: 'src/App.test.tsx',
    base: 'vite-react/app/App.test.tsx',
    parameters: { './router': { question: 'router' } },
    groups: ROUTER_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'vite-react',
    path: 'src/components/features/app-header/AppHeader.test.tsx',
    base: 'vite-react/app-header-test/AppHeader.test.tsx',
    parameters: { './router': { question: 'router' } },
    groups: ROUTER_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'vite-react',
    path: 'src/components/features/route-error/RouteError.test.tsx',
    base: 'vite-react/route-error/RouteError.test.tsx',
    parameters: { './router': { question: 'router' } },
    groups: ROUTER_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'vite-react',
    path: 'src/root.tsx',
    base: 'vite-react/root/root.tsx',
    parameters: {
      './mocking': { question: 'mocking', default: 'msw-off' },
      './styling': { question: 'styling', default: 'classes' },
    },
    groups: ROUTER_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'vite-react',
    path: 'vite.config.ts',
    where: { styling: 'css' },
    base: 'vite-react/vite-config/vite.config.ts',
    parameters: VITE_CONFIG_PARAMETERS,
    groups: ROUTER_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'vite-react',
    path: 'vite.config.ts',
    where: { styling: 'tailwind' },
    base: 'vite-react/vite-config/vite.config.tailwind.ts',
    parameters: VITE_CONFIG_PARAMETERS,
    groups: ROUTER_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'vite-react',
    path: 'vite.config.ts',
    where: { styling: 'stylex' },
    base: 'vite-react/vite-config/vite.config.stylex.ts',
    parameters: VITE_CONFIG_PARAMETERS,
    groups: ROUTER_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'vite-react',
    path: 'vitest.config.ts',
    base: 'vite-react/vitest-config/vitest.config.ts',
    parameters: {
      './router': { question: 'router', default: 'single-page' },
    },
    groups: ROUTER_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
];
