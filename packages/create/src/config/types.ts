// Here because `targets/` and `answers/` read each other's vocabulary; both take it from below.
import type {
  Agent,
  Browser,
  E2e,
  HostedFramework,
  Language,
  Layout,
  Library,
  PackageManager,
  Plugin,
  Stories,
  Surface,
  TargetId,
  Testing,
  TypeSafety,
} from './vocabulary';

// The target decides the runner; `testing` records it, or `none`.
export type TestRunner = Exclude<Testing, 'none'>;

export interface TestRunnerParts {
  devDependencies: string[];
  // Yarn installs no peers.
  yarnPeers: string[];
  // Left out of a library, whose suites run in node.
  domDevDependencies: string[];
  test: string;
  coverage: string;
  // The tsconfig `types` entry that declares the globals.
  types: string;
}

export type Styling = 'tailwind' | 'stylex';

export type Form = 'tanstack-form' | 'react-hook-form';

export type Router = 'react-router' | 'react-router-framework' | 'tanstack-router';

export type Store
  = 'zustand'
    | 'redux-toolkit'
    | 'tanstack-store'
    | 'pinia'
    | 'ngrx-signals'
    | 'nanostores';

export type Data = 'tanstack-query' | 'rtk-query';

export type Mocking = 'msw';

// A record's value reads `Answers` (`rtk-query`'s `only`), so this is written out, not derived.
export interface Answers {
  target: TargetId;
  browser: Browser;
  // Absent means `popup` and `background`, what a config without the answer describes.
  surfaces?: Surface[];
  // Absent means the host's own plain-TypeScript shape.
  hostedFramework?: HostedFramework;
  testing: Testing;
  // Absent is no end-to-end suite.
  e2e?: E2e;
  // Absent is no component workshop.
  stories?: Stories;
  packageManager: PackageManager;
  // Absent in a config that does not record them.
  packageManagerVersion?: string;
  nodeVersion?: string;
  libraries: Library[];
  // Absent is plain CSS.
  styling?: Styling;
  form?: Form;
  router?: Router;
  // Absent is the framework's own state.
  store?: Store;
  // `rtk-query` is legal only with the Redux store that ships it.
  data?: Data;
  // Absent is an api layer that answers locally.
  mocking?: Mocking;
  // Absent is no i18n. English ships with any choice, as the fallback.
  languages?: Language[];
  typeSafety: TypeSafety;
  agents: Agent[];
  plugins: Plugin[];
  layout: Layout;
  // One manifest each: Chrome rejects `browser_specific_settings` and AMO requires it.
  browsers?: Browser[];
}

// Asked or recorded once for the whole repository; every other answer is a project's own.
export type WorkspaceKey
  = 'layout'
    | 'packageManager'
    | 'packageManagerVersion'
    | 'nodeVersion'
    | 'typeSafety'
    | 'agents'
    | 'plugins';

export type WorkspaceAnswers = Pick<Answers, WorkspaceKey>;

// `name` is required in a monorepo's v2 config; a v1 config lifts to one unnamed project.
export interface ProjectConfig extends Omit<Answers, WorkspaceKey> {
  name?: string;
}

export interface Host {
  packageManager: PackageManager;
  packageManagerVersion: string;
  nodeVersion: string;
}

// `create` records the host's Node and `sync` fills it, so it is always there by write time.
export type HostedAnswers = Answers & Required<Pick<Answers, 'nodeVersion'>>;

export type Stage
  = 'lint'
    | 'package'
    | 'standard'
    | 'install'
    | 'fix';

export type RunOutput = 'capture' | 'inherit';

// One record, so `sync` and `create --existing` discover the same files.
export interface ProjectShape {
  setupTests: readonly string[];
  styleEntries: readonly string[];
}

type NamingConvention
  = 'PASCAL_CASE'
    | 'CAMEL_CASE'
    | 'KEBAB_CASE';

// `check-file` micromatches the basename, so a folder rule can admit `[slug]`.
type NamingRule = NamingConvention | (string & {});

export type NamingMap = Record<string, NamingRule>;

export type Framework
  = 'react'
    | 'next'
    | 'react-native'
    | 'vue'
    | 'nuxt'
    | 'svelte'
    | 'solid'
    | 'angular';

export type LinteljsFramework
  = 'react'
    | 'vue'
    | 'solid'
    | 'angular'
    | 'svelte'
    | 'next'
    | 'nuxt'
    | 'sveltekit'
    | 'analog'
    | 'expo'
    | 'astro'
    | 'wxt';

export type LinteljsIsland = 'react' | 'vue' | 'solid' | 'svelte' | 'angular';

interface ResolverOptions {
  project?: string;
  conditionNames?: string[];
  noWarnOnMultipleProjects?: boolean;
}

interface TailwindOptions {
  entryPoint?: string;
}

type LinteljsWxtIsland = Exclude<LinteljsIsland, 'angular'>;

interface LinteljsAnswerOptions {
  root?: string;
  tsconfig?: string;
  gitignore?: boolean;
  ignores?: string[];
  naming?: NamingMap;
  folderNaming?: NamingMap;
  resolver?: ResolverOptions;
  aliasExempt?: string[];
  enforceRelativeImports?: boolean;
  typescript?: boolean;
  html?: boolean;
  testing?: 'vitest' | 'jest';
  e2e?: 'playwright';
  stories?: 'storybook';
  router?: 'tanstack-router';
  data?: 'tanstack-query';
  styling?: 'tailwind' | 'stylex';
  tailwind?: TailwindOptions;
}

interface LinteljsFrameworkOptions {
  framework?: Exclude<LinteljsFramework, 'wxt'>;
  islands?: LinteljsIsland[];
}

interface LinteljsWxtOptions {
  framework: 'wxt';
  islands?: LinteljsWxtIsland[];
}

export type LinteljsOptions = LinteljsAnswerOptions & (LinteljsFrameworkOptions | LinteljsWxtOptions);

export type {
  Agent,
  Browser,
  E2e,
  HostedFramework,
  Language,
  Layout,
  Library,
  PackageManager,
  Plugin,
  Stories,
  Surface,
  TargetId,
  Testing,
  TypeSafety,
} from './vocabulary';

// Redeclared, not imported: this package installs before eslint-config publishes. `src/types.test.ts` pins them equal.
