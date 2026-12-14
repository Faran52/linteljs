import {
  CONFIG_SCHEMA_URL,
  CURRENT_SCHEMA_VERSION,
  PROJECT_NAME_PATTERN,
  WORKSPACE_KEYS,
} from '../constants';

import { isWorkspaceKey } from './projectUtils';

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

interface TargetConst {
  const: string;
}

interface TargetProperty {
  target: TargetConst;
}

interface TargetCondition {
  properties: TargetProperty;
  required: string[];
}

interface RequiredAnswers {
  required: AnswerKey[];
}

interface TargetBranch {
  if: TargetCondition;
  then: RequiredAnswers;
}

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

// One branch per target, requiring the project keys that shell offers, in ask order.
const branchesOf = (
  project: readonly QuestionData[],
  requiredByTarget: Readonly<Record<string, readonly AnswerKey[]>>,
): TargetBranch[] => {
  const targets = project
    .filter((question): question is Question<'choice'> => {
      return question.key === 'target' && question.kind === 'choice';
    })
    .flatMap(({ values }) => {
      return Object.keys(values);
    });

  const projectKeys = project
    .map(({ key }) => {
      return key;
    });

  return targets
    .map((target) => {
      const required = new Set(requiredByTarget[target]);
      const keys = projectKeys
        .filter((key) => {
          return required.has(key);
        });
      const branch: TargetBranch = {
        if: {
          properties: { target: { const: target } },
          required: ['target'],
        },
        then: { required: keys },
      };

      return branch;
    });
};

const propertiesOf = (questions: readonly QuestionData[]): Record<string, SchemaProperty> => {
  const properties: Record<string, SchemaProperty> = {};

  for (const question of questions) {
    properties[question.key] = propertyFor(question);
  }

  return properties;
};

// Generated from the questions and each shell's offers; `catalogReader.test.ts` pins both checked-in copies against it.
export const schemaFor = (
  questions: readonly QuestionData[],
  requiredByTarget: Readonly<Record<string, readonly AnswerKey[]>>,
): string => {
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
      ...WORKSPACE_KEYS,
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
          required: ['target'],
          properties: {
            name: {
              description: 'The project\'s directory under apps/ or packages/; required in a monorepo.',
              type: 'string',
              pattern: PROJECT_NAME_PATTERN,
            },
            ...propertiesOf(project),
          },
          allOf: branchesOf(project, requiredByTarget),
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
