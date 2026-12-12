import {
  isEqual,
  omit,
  pick,
} from 'es-toolkit';

import { isJsonObject } from '@utils/objectUtils';

import {
  CONFIG_SCHEMA_URL,
  CURRENT_SCHEMA_VERSION,
  EXPECTED,
  PROJECT_NAME_PATTERN,
  SCHEMA_URLS,
  type SchemaVersion,
  TOP_KEYS,
  WORKSPACE_KEYS,
} from '../constants';
import {
  ANSWER_KEYS,
  DEFAULT_ANSWERS,
  type LinteljsConfig,
} from '../registry';

import { isWorkspaceKey } from './projectUtils';
import {
  isJsonArray,
  type JsonValue,
  questionOf,
  readAnswer,
  refuseDuplicates,
  unaskedValueOf,
} from './readUtils';
import { unmetOf } from './recordUtils';

import type { Answers } from '@config/types';
import type { ShellOffers } from '../types';

type ConfigObject = Partial<Record<keyof typeof EXPECTED, JsonValue>>;

type RawConfig = Record<string, JsonValue>;

type OffersOf = (target: Answers['target']) => ShellOffers;

interface NamedAnswers extends Answers {
  name?: string;
}

interface FlatProject {
  flat: RawConfig;
  name?: string;
}

const expectedKeys = Object.keys(EXPECTED);

const isConfigObject = (value: unknown): value is RawConfig => {
  return isJsonObject(value);
};

const schemaVersionOf = (value: JsonValue | undefined): SchemaVersion => {
  if (typeof value !== 'number') {
    throw new Error('schemaVersion must be 1 or 2');
  }

  if (value !== 1 && value !== CURRENT_SCHEMA_VERSION) {
    throw new Error(`linteljs.config.json schema version ${String(value)} is unsupported; update @linteljs/create`);
  }

  return value;
};

const unofferedPickOf = (offered: readonly string[], chosen: JsonValue | undefined): string | undefined => {
  const picks = isJsonArray(chosen) ? chosen : [chosen];

  return picks
    .filter((pick) => {
      return typeof pick === 'string';
    })
    .find((pick) => {
      return !offered.includes(pick);
    });
};

// An answer the shell does not ask must sit at its unasked value; one it asks must pick what it offers.
const refuseMisfit = (answers: Answers, offers: ShellOffers): void => {
  for (const key of ANSWER_KEYS) {
    const offered = offers.offered[key];

    if (offered === undefined) {
      continue;
    }

    const unasked = unaskedValueOf(questionOf(key));

    if (offered.length === 0 && !isEqual(answers[key], unasked)) {
      throw new Error(`${key} is not an answer for ${answers.target}`);
    }

    const unoffered = offered.length > 0 ? unofferedPickOf(offered, answers[key]) : undefined;

    if (unoffered !== undefined) {
      throw new Error(`${unoffered} is not an answer for ${answers.target}`);
    }
  }

  for (const key of ANSWER_KEYS) {
    const chosen = answers[key];

    if (chosen === undefined) {
      continue;
    }

    const question = questionOf(key);
    const values = [chosen].flat();
    const refused = values
      .find((value) => {
        return unmetOf(question, value, answers) !== undefined;
      });

    if (refused !== undefined) {
      throw new Error(`${refused} is not an answer for ${answers.target}`);
    }
  }
};

// The library answers, apart so neither half outgrows its complexity budget.
const libraryAnswersFrom = (parsed: ConfigObject): Partial<Answers> => {
  const stylingValue = readAnswer('styling', parsed.styling);
  const formValue = readAnswer('form', parsed.form);
  const routerValue = readAnswer('router', parsed.router);
  const storeValue = readAnswer('store', parsed.store);
  const dataValue = readAnswer('data', parsed.data);
  const mockingValue = readAnswer('mocking', parsed.mocking);
  const languagesValue = readAnswer('languages', parsed.languages);
  const e2eValue = readAnswer('e2e', parsed.e2e);
  const storiesValue = readAnswer('stories', parsed.stories);
  const libraryAnswers: Partial<Answers> = {
    ...(stylingValue === undefined ? {} : { styling: stylingValue }),
    ...(formValue === undefined ? {} : { form: formValue }),
    ...(routerValue === undefined ? {} : { router: routerValue }),
    ...(storeValue === undefined ? {} : { store: storeValue }),
    ...(dataValue === undefined ? {} : { data: dataValue }),
    ...(mockingValue === undefined ? {} : { mocking: mockingValue }),
    ...(languagesValue === undefined ? {} : { languages: languagesValue }),
    ...(e2eValue === undefined ? {} : { e2e: e2eValue }),
    ...(storiesValue === undefined ? {} : { stories: storiesValue }),
  };

  return libraryAnswers;
};

// `exactOptionalPropertyTypes` refuses a key written `undefined`, so each optional answer is a conditional spread.
const answersFrom = (parsed: ConfigObject): Answers => {
  const surfacesValue = readAnswer('surfaces', parsed.surfaces);
  const hostedFrameworkValue = readAnswer('hostedFramework', parsed.hostedFramework);
  const managerVersionValue = readAnswer('packageManagerVersion', parsed.packageManagerVersion);
  const nodeVersionValue = readAnswer('nodeVersion', parsed.nodeVersion);
  const browsersValue = readAnswer('browsers', parsed.browsers);

  const config: Answers = {
    target: readAnswer('target', parsed.target),
    // Defaults, so a config without the extension axes still parses.
    browser: parsed.browser === undefined ? DEFAULT_ANSWERS.browser : readAnswer('browser', parsed.browser),
    ...(surfacesValue === undefined ? {} : { surfaces: surfacesValue }),
    ...(hostedFrameworkValue === undefined ? {} : { hostedFramework: hostedFrameworkValue }),
    testing: readAnswer('testing', parsed.testing),
    packageManager: readAnswer('packageManager', parsed.packageManager),
    ...(managerVersionValue === undefined ? {} : { packageManagerVersion: managerVersionValue }),
    ...(nodeVersionValue === undefined ? {} : { nodeVersion: nodeVersionValue }),
    libraries: readAnswer('libraries', parsed.libraries),
    ...libraryAnswersFrom(parsed),
    typeSafety: readAnswer('typeSafety', parsed.typeSafety),
    agents: readAnswer('agents', parsed.agents),
    ...(browsersValue === undefined ? {} : { browsers: browsersValue }),
    plugins: readAnswer('plugins', parsed.plugins),
    layout: parsed.layout === undefined ? DEFAULT_ANSWERS.layout : readAnswer('layout', parsed.layout),
  };

  return config;
};

const projectFrom = (parsed: ConfigObject, offersOf: OffersOf): Answers => {
  const schemaVersion = schemaVersionOf(parsed.schemaVersion);

  const unexpected = Object.keys(parsed)
    .find((key) => {
      return !expectedKeys.includes(key);
    });

  if (unexpected !== undefined) {
    throw new Error(`linteljs.config.json has unexpected property: ${unexpected}`);
  }

  const expectedSchema = SCHEMA_URLS[schemaVersion];

  if (parsed.$schema !== expectedSchema) {
    throw new Error(`$schema must be ${expectedSchema}`);
  }

  const answers = answersFrom(parsed);
  const offers = offersOf(answers.target);

  refuseMisfit(answers, offers);

  return answers;
};

// Each project read flat, its workspace answers copied in, so one reader serves v1 and v2.
const flatProjectOf = (top: RawConfig, item: JsonValue): FlatProject => {
  if (!isConfigObject(item)) {
    throw new Error('each of projects must be an object');
  }

  const { name, ...fields } = item;
  const shared = Object.keys(fields)
    .find((key) => {
      return isWorkspaceKey(key);
    });

  if (shared !== undefined) {
    throw new Error(`${shared} is a workspace answer: set it above projects`);
  }

  if (name !== undefined && typeof name !== 'string') {
    throw new Error('a project name must be a string');
  }

  const project: FlatProject = {
    flat: {
      ...top,
      ...fields,
    },
    ...(name === undefined ? {} : { name }),
  };

  return project;
};

const flatProjectsOf = (raw: RawConfig): [FlatProject, ...FlatProject[]] => {
  if (raw['schemaVersion'] !== CURRENT_SCHEMA_VERSION) {
    const legacy: [FlatProject] = [{ flat: raw }];

    return legacy;
  }

  const { projects, ...top } = raw;
  const unexpected = Object.keys(top)
    .find((key) => {
      return !TOP_KEYS.includes(key);
    });

  if (unexpected !== undefined) {
    throw new Error(`linteljs.config.json has unexpected property: ${unexpected}`);
  }

  if (!isJsonArray(projects)) {
    throw new Error('projects must be an array');
  }

  const [first, ...others] = projects;

  if (first === undefined) {
    throw new Error('projects must name at least one project');
  }

  const flats: [FlatProject, ...FlatProject[]] = [
    flatProjectOf(top, first),
    ...others
      .map((item) => {
        return flatProjectOf(top, item);
      }),
  ];

  return flats;
};

const refuseProjectNames = (layout: Answers['layout'], names: (string | undefined)[]): void => {
  if (layout === 'single' && names.length > 1) {
    throw new Error('a single layout holds one project');
  }

  if (layout === 'monorepo' && names
    .some((name) => {
      return name === undefined || !new RegExp(PROJECT_NAME_PATTERN, 'v').test(name);
    })) {
    throw new Error(`each project in a monorepo needs a name matching ${PROJECT_NAME_PATTERN}`);
  }

  refuseDuplicates(names
    .filter((name) => {
      return name !== undefined;
    }), 'project names');
};

const readProject = ({ flat, name }: FlatProject, offersOf: OffersOf): NamedAnswers => {
  const project: NamedAnswers = {
    ...(name === undefined ? {} : { name }),
    ...projectFrom(flat, offersOf),
  };

  return project;
};

const configFrom = (raw: RawConfig, offersOf: OffersOf): LinteljsConfig => {
  const [first, ...others] = flatProjectsOf(raw);
  const head = readProject(first, offersOf);
  const tail = others
    .map((project) => {
      return readProject(project, offersOf);
    });
  const read = [head, ...tail];
  const workspace = pick(head, WORKSPACE_KEYS);

  // A v1 config is one unnamed project, so only v2 has names to check.
  if (raw['schemaVersion'] === CURRENT_SCHEMA_VERSION) {
    refuseProjectNames(workspace.layout, read
      .map(({ name }) => {
        return name;
      }));
  }

  const config: LinteljsConfig = {
    $schema: CONFIG_SCHEMA_URL,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    ...workspace,
    projects: [
      omit(head, WORKSPACE_KEYS),
      ...tail
        .map((project) => {
          return omit(project, WORKSPACE_KEYS);
        }),
    ],
  };

  return config;
};

// The caller reads each target's shell offers, since the catalog lives in a ring this one may not import.
export const parseLinteljsConfig = (text: string, offersOf: OffersOf): LinteljsConfig => {
  try {
    const parsed: unknown = JSON.parse(text);

    if (!isConfigObject(parsed)) {
      throw new Error('linteljs.config.json must be a JSON object');
    }

    return configFrom(parsed, offersOf);
  }
  catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error('linteljs.config.json is not valid JSON');
    }

    throw error;
  }
};
