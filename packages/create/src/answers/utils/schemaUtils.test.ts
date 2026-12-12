import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { Ajv2020 } from 'ajv/dist/2020';

import { QUESTIONS } from '@config/vocabulary';

import { filesUnder } from '@disk';

import { schemaFor } from './schemaUtils';

interface RequiredKeys {
  required: string[];
}

interface ProjectsSchema {
  items: RequiredKeys;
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

const packageRoot = join(import.meta.dirname, '../../..');
const workspaceRoot = join(packageRoot, '../..');

const copiesOf = async (file: string): Promise<string[]> => {
  const canonical = readFile(join(workspaceRoot, 'schemas', file), 'utf8');
  const packaged = readFile(join(packageRoot, 'templates/schemas', file), 'utf8');

  return Promise.all([canonical, packaged]);
};

describe('schemaFor', () => {
  it('matches both checked-in copies of the v2 schema', async () => {
    const [canonical, packaged] = await copiesOf('linteljs.config.v2.schema.json');
    const generated = schemaFor(QUESTIONS);

    expect(canonical).toBe(generated);
    expect(packaged).toBe(generated);
  });

  // Its `$schema` URL still resolves for v1 projects.
  it('ships the v1 schema unchanged', async () => {
    const [canonical, packaged] = await copiesOf('lintel.config.v1.schema.json');

    expect(packaged).toBe(canonical);
  });

  it('excuses only browser and layout from the required list a choice or multi answer otherwise joins', () => {
    const schema = JSON.parse(schemaFor(QUESTIONS)) as GeneratedSchema;

    expect(schema.required).not.toContain('browser');
    expect(schema.required).not.toContain('layout');

    const expected = [
      '$schema',
      'schemaVersion',
      'packageManager',
      'typeSafety',
      'agents',
      'plugins',
      'projects',
    ];
    expect(schema.required).toEqual(expected);
    const projectRequired = schema.properties.projects.items.required;
    const expectedProject = [
      'target',
      'testing',
      'libraries',
    ];
    expect(projectRequired).toEqual(expectedProject);
  });
});

describe('schemaFor, on none', () => {
  it('offers none in the enums of the questions with their own none, and where none is a value', () => {
    const schema = JSON.parse(schemaFor(QUESTIONS)) as ProjectEnums;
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
