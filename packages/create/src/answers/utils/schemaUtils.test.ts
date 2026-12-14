import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { Ajv2020 } from 'ajv/dist/2020';

import { type AnswerKey, QUESTIONS } from '@config/vocabulary';

import { filesUnder } from '@disk';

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
    'layout',
    'packageManager',
  ],
  'vite-crx': [
    'browsers',
    'target',
    'browser',
    'nodeVersion',
  ],
};

const LITERAL_TARGETS = Object.keys(REQUIRED_BY_TARGET);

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

  it('requires the workspace keys at the top and target in every project', () => {
    const schema = JSON.parse(schemaFor(QUESTIONS, REQUIRED_BY_TARGET)) as GeneratedSchema;
    const expected = [
      '$schema',
      'schemaVersion',
      'layout',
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
    expect(projectRequired).toEqual(['target']);
  });

  it('branches per target on the project keys its shell requires, in ask order, without workspace keys', () => {
    const schema = JSON.parse(schemaFor(QUESTIONS, REQUIRED_BY_TARGET)) as GeneratedSchema;
    const branches = schema.properties.projects.items.allOf
      .filter((branch) => {
        return LITERAL_TARGETS.includes(branch.if.properties.target.const);
      });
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

  it('writes one branch per target value, empty where a target has no entry', () => {
    const schema = JSON.parse(schemaFor(QUESTIONS, REQUIRED_BY_TARGET)) as GeneratedSchema;
    const { allOf } = schema.properties.projects.items;
    const targets = allOf
      .map((branch) => {
        return branch.if.properties.target.const;
      });
    const next = allOf
      .find((branch) => {
        return branch.if.properties.target.const === 'next';
      });

    const expected = [
      'vite-react',
      'next',
      'vite-vue',
      'nuxt',
      'sveltekit',
      'vite-solid',
      'angular-cli',
      'astro',
      'vite-crx',
      'expo',
      'typescript',
    ];

    expect(targets).toEqual(expected);
    expect(next?.then.required).toEqual([]);
  });
});

describe('schemaFor, on none', () => {
  it('offers none in the enums of the questions with their own none, and where none is a value', () => {
    const schema = JSON.parse(schemaFor(QUESTIONS, REQUIRED_BY_TARGET)) as ProjectEnums;
    const { properties } = schema.properties.projects.items;
    const withNone = Object.keys(properties)
      .filter((key) => {
        return properties[key]?.enum?.includes('none') === true;
      });
    const expected = [
      'hostedFramework',
      'testing',
      'e2e',
      'stories',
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
