// Here because `targets/` and `answers/` read each other's vocabulary; both take it from below.
import type {
  Agent,
  Browser,
  Data,
  E2e,
  Form,
  HostedFramework,
  Language,
  Library,
  Mocking,
  PackageManager,
  Plugin,
  Router,
  Store,
  Stories,
  Styling,
  Surface,
  TargetId,
  Testing,
  TypeSafety,
} from './vocabulary';

export interface Answers {
  target: TargetId;
  browser?: Browser;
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
  packageManagerVersion: string;
  nodeVersion: string;
  libraries?: Library[];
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
  // One manifest each: Chrome rejects `browser_specific_settings` and AMO requires it.
  browsers?: Browser[];
}

// Asked or recorded once for the whole repository; every other answer is a project's own.
export type WorkspaceKey
  = 'packageManager'
    | 'packageManagerVersion'
    | 'nodeVersion'
    | 'typeSafety'
    | 'agents'
    | 'plugins';

export type WorkspaceAnswers = Pick<Answers, WorkspaceKey>;

export interface ProjectConfig extends Omit<Answers, WorkspaceKey> {
  name: string;
}

export interface Host {
  packageManager: PackageManager;
  packageManagerVersion: string;
  nodeVersion: string;
}

export type RunOutput = 'capture' | 'inherit';

export type {
  Agent,
  Browser,
  Data,
  E2e,
  Form,
  HostedFramework,
  Language,
  Library,
  Mocking,
  PackageManager,
  Plugin,
  Router,
  Store,
  Stories,
  Styling,
  Surface,
  TargetId,
  Testing,
  TypeSafety,
} from './vocabulary';
