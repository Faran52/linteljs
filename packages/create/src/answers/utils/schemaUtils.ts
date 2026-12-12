import {
  CONFIG_SCHEMA_URL,
  CURRENT_SCHEMA_VERSION,
  PROJECT_NAME_PATTERN,
} from '../constants';

import { isWorkspaceKey } from './projectUtils';
import { isOptional } from './readUtils';

import type { AnswerKey } from '@config/vocabulary';
import type { QuestionData } from '../types';

interface SchemaPropertyNames {
  pattern: string;
}

interface SchemaProperty {
  type?: 'array' | 'boolean' | 'object' | 'string';
  const?: number | string;
  enum?: readonly string[];
  // `JSON.stringify` writes no key for an undefined value.
  description?: string | undefined;
  items?: SchemaProperty;
  minLength?: number;
  minItems?: number | undefined;
  pattern?: string;
  uniqueItems?: boolean;
  propertyNames?: SchemaPropertyNames;
  additionalProperties?: SchemaProperty;
}

interface Kinded<K extends QuestionData['kind']> {
  kind: K;
}

type Question<K extends QuestionData['kind']> = Extract<QuestionData, Kinded<K>>;

// `browser` and `layout` stay out of `required`: `configFrom` defaults them for configs that predate them.
const DEFAULTED = new Set<AnswerKey>(['browser', 'layout']);

const isRequired = (key: AnswerKey): boolean => {
  return !DEFAULTED.has(key) && !isOptional(key);
};

const withDescription = (record: QuestionData): Partial<SchemaProperty> => {
  const descriptionPart: Partial<SchemaProperty> = { description: record.description };

  return descriptionPart;
};

const enumProperty = (record: Question<'choice'>): SchemaProperty => {
  const property: SchemaProperty = {
    ...withDescription(record),
    enum: record.none === undefined ? Object.keys(record.values) : ['none', ...Object.keys(record.values)],
  };

  return property;
};

const enumListProperty = (record: Question<'multi'>): SchemaProperty => {
  const property: SchemaProperty = {
    type: 'array',
    ...withDescription(record),
    items: { enum: Object.keys(record.values) },
    minItems: record.minimum,
    uniqueItems: true,
  };

  return property;
};

const textProperty = (record: Question<'text'>): SchemaProperty => {
  const property: SchemaProperty = {
    type: 'string',
    ...withDescription(record),
    pattern: record.pattern,
  };

  return property;
};

const propertyFor = (record: QuestionData): SchemaProperty => {
  switch (record.kind) {
    case 'text': {
      return textProperty(record);
    }

    case 'multi': {
      return enumListProperty(record);
    }

    case 'choice': {
      return enumProperty(record);
    }
  }
};

const requiredOf = (questions: readonly QuestionData[]): AnswerKey[] => {
  return questions
    .map(({ key }) => {
      return key;
    })
    .filter(isRequired);
};

const propertiesOf = (questions: readonly QuestionData[]): Record<string, SchemaProperty> => {
  const properties: Record<string, SchemaProperty> = {};

  for (const question of questions) {
    properties[question.key] = propertyFor(question);
  }

  return properties;
};

// Generated from the questions; `schemaUtils.test.ts` pins both checked-in copies against it.
export const schemaFor = (questions: readonly QuestionData[]): string => {
  const workspace = questions
    .filter(({ key }) => {
      return isWorkspaceKey(key);
    });
  const project = questions
    .filter(({ key }) => {
      return !isWorkspaceKey(key);
    });

  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: CONFIG_SCHEMA_URL,
    title: 'LintelJS configuration',
    type: 'object',
    additionalProperties: false,
    required: [
      '$schema',
      'schemaVersion',
      ...requiredOf(workspace),
      'projects',
    ],
    properties: {
      $schema: { const: CONFIG_SCHEMA_URL },
      schemaVersion: { const: CURRENT_SCHEMA_VERSION },
      ...propertiesOf(workspace),
      projects: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          additionalProperties: false,
          required: requiredOf(project),
          properties: {
            name: {
              description: 'The project\'s directory under apps/ or packages/; required in a monorepo.',
              type: 'string',
              pattern: PROJECT_NAME_PATTERN,
            },
            ...propertiesOf(project),
          },
        },
      },
    },
    // An absent layout is single, so the first rule applies to it too.
    allOf: [
      {
        if: { properties: { layout: { const: 'single' } } },
        then: { properties: { projects: { maxItems: 1 } } },
      },
      {
        if: {
          required: ['layout'],
          properties: { layout: { const: 'monorepo' } },
        },
        then: { properties: { projects: { items: { required: ['name'] } } } },
      },
    ],
  };

  return `${JSON.stringify(schema, null, 2)}\n`;
};
