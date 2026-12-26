import { Linter, type Rule } from 'eslint';

import type { RuleNode, SourceCode } from '../src/utils/ruleUtils.ts';

type Parser = NonNullable<Linter.LanguageOptions['parser']>;

// No public constructor for `SourceCode`, so a throwaway rule captures one.
export interface ParsedSnippet {
  sourceCode: SourceCode;
  firstNode: (type: string) => RuleNode;
  lastNode: (type: string) => RuleNode;
}

export const sourceCodeFrom = (
  code: string,
  parser?: Parser,
  parserOptions: Linter.ParserOptions = {},
): ParsedSnippet => {
  const linter = new Linter();
  const nodes: RuleNode[] = [];
  let captured: SourceCode | undefined;

  // Annotated: inference would narrow `context` below what a flat config expects.
  const capture: Rule.RuleModule = {
    create: (context) => {
      captured = context.sourceCode;

      const listener: Rule.RuleListener = {
        '*': (node: RuleNode) => {
          nodes.push(node);
        },
      };

      return listener;
    },
  };

  linter.verify(code, [
    {
      plugins: { probe: { rules: { capture } } },
      languageOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        ...parser === undefined ? {} : { parser },
        parserOptions,
      },
      rules: { 'probe/capture': 'error' },
    },
  ]);

  if (!captured) {
    throw new Error(`snippet did not parse: ${code}`);
  }

  const sourceCode = captured;

  const of = (found: RuleNode | undefined, type: string): RuleNode => {
    if (!found) {
      throw new Error(`no ${type} in snippet`);
    }

    return found;
  };

  const parsed: ParsedSnippet = {
    sourceCode,
    firstNode: (type: string): RuleNode => {
      const found = nodes
        .find((node) => {
          return node.type === type;
        });

      return of(found, type);
    },
    lastNode: (type: string): RuleNode => {
      const found = nodes
        .findLast((node) => {
          return node.type === type;
        });

      return of(found, type);
    },
  };

  return parsed;
};
