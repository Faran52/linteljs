import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { Ajv2020 } from 'ajv/dist/2020';

import { type AnswerKey, QUESTIONS } from '@config/vocabulary';

import { filesUnder } from '@disk';

import { CONFIG_SCHEMA_URL } from '../constants';

import { schemaFor } from './schemaUtils';

interface RequiredKeys {
  required: string[];
}

interface TargetConst {
  const: string;
}

interface TargetProperty {
  target: TargetConst;
}

interface TargetCondition {
  properties: TargetProperty;
}

interface TargetBranch {
  if: TargetCondition;
  then: RequiredKeys;
}

interface ProjectItems extends RequiredKeys {
  allOf: TargetBranch[];
}

interface ProjectsSchema {
  items: ProjectItems;
}

interface SchemaProperties {
  projects: ProjectsSchema;
}

interface EnumProperty {
  enum?: string[];
}

interface ProjectEnums {
  properties: Record<'projects', Record<'items', Record<'properties', Record<string, EnumProperty>>>>;
}

interface GeneratedSchema extends RequiredKeys {
  properties: SchemaProperties;
}

const REQUIRED_BY_TARGET: Readonly<Record<string, readonly AnswerKey[]>> = {
  'vite-react': [
    'target',
    'testing',
    'packageManager',
  ],
  'vite-crx': [
    'browsers',
    'target',
    'browser',
    'nodeVersion',
  ],
};

const packageRoot = join(import.meta.dirname, '../../..');
const workspaceRoot = join(packageRoot, '../..');

const copiesOf = async (file: string): Promise<string[]> => {
  const canonical = readFile(join(workspaceRoot, 'schemas', file), 'utf8');
  const packaged = readFile(join(packageRoot, 'templates/schemas', file), 'utf8');

  return Promise.all([canonical, packaged]);
};

describe('schemaFor', () => {
  // Its `$schema` URL still resolves for v1 projects.
  it('ships the v1 schema unchanged', async () => {
    const [canonical, packaged] = await copiesOf('lintel.config.v1.schema.json');

    expect(packaged).toBe(canonical);
  });

  it('requires the workspace keys at the top and a name and target in every project', () => {
    const schema = JSON.parse(schemaFor(QUESTIONS, REQUIRED_BY_TARGET)) as GeneratedSchema;
    const expected = [
      '$schema',
      'schemaVersion',
      'packageManager',
      'packageManagerVersion',
      'nodeVersion',
      'typeSafety',
      'agents',
      'plugins',
      'projects',
    ];
    const projectRequired = schema.properties.projects.items.required;

    expect(schema.required).toEqual(expected);
    expect(projectRequired).toEqual(['name', 'target']);
  });

  it.each([
    [
      'a 2.0 config of two projects, with no layout',
      {},
      2,
      true,
    ],
    [
      'two projects in a monorepo',
      { layout: 'monorepo' },
      2,
      true,
    ],
    [
      'one project in a single layout',
      { layout: 'single' },
      1,
      true,
    ],
    [
      'two projects in a single layout',
      { layout: 'single' },
      2,
      false,
    ],
  ])('reads %s', (_, recorded, count, expected) => {
    const ajv = new Ajv2020({ allowUnionTypes: true });
    const schemaText = schemaFor(QUESTIONS, REQUIRED_BY_TARGET);
    const validate = ajv.compile(JSON.parse(schemaText));
    const names = ['web', 'docs'];
    const projects = names
      .slice(0, count)
      .map((name) => {
        const project = {
          name,
          target: 'next',
        };

        return project;
      });
    const isValid = validate({
      $schema: CONFIG_SCHEMA_URL,
      schemaVersion: 2,
      ...recorded,
      packageManager: 'pnpm',
      packageManagerVersion: '12.0.0',
      nodeVersion: '26.0.0',
      typeSafety: 'strict',
      agents: [],
      plugins: [],
      projects,
    });

    expect(isValid).toBe(expected);
  });

  it('branches per target on the project keys its shell requires, in ask order, without workspace keys', () => {
    const schema = JSON.parse(schemaFor(QUESTIONS, REQUIRED_BY_TARGET)) as GeneratedSchema;
    const branches = schema.properties.projects.items.allOf;
    const expected = [
      {
        if: {
          properties: { target: { const: 'vite-react' } },
          required: ['target'],
        },
        then: { required: ['target', 'testing'] },
      },
      {
        if: {
          properties: { target: { const: 'vite-crx' } },
          required: ['target'],
        },
        then: { required: [
          'target',
          'browser',
          'browsers',
        ] },
      },
    ];

    expect(branches).toEqual(expected);
  });
});

describe('schemaFor, on none', () => {
  it('offers none in the enums of the questions with their own none', () => {
    const schema = JSON.parse(schemaFor(QUESTIONS, REQUIRED_BY_TARGET)) as ProjectEnums;
    const { properties } = schema.properties.projects.items;
    const withNone = Object.keys(properties)
      .filter((key) => {
        return properties[key]?.enum?.includes('none') === true;
      });
    const expected = [
      'hostedFramework',
      'e2e',
    ];

    expect(withNone).toEqual(expected);
  });
});

describe('share.schema.json', () => {
  it('accepts every share.json under the templates', async () => {
    const templates = join(packageRoot, 'templates');
    const schemaText = await readFile(join(templates, 'schemas/share.schema.json'), 'utf8');
    const ajv = new Ajv2020({
      allErrors: true,
      allowUnionTypes: true,
    });
    const validate = ajv.compile(JSON.parse(schemaText));
    const paths = await filesUnder(templates);
    const shares = paths
      .filter((path) => {
        return path.endsWith('/share.json');
      })
      .toSorted((left, right) => {
        return left.localeCompare(right);
      });
    const reads = shares
      .map(async (path) => {
        const text = await readFile(join(templates, path), 'utf8');
        const valid = validate(JSON.parse(text));

        if (valid) {
          const none: string[] = [];

          return none;
        }

        const failed = [`${path}: ${ajv.errorsText(validate.errors)}`];

        return failed;
      });
    const results = await Promise.all(reads);
    const failures = results.flat();

    expect(failures).toEqual([]);
  });
});
