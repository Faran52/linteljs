import { topAnchorOf } from '../../utils/anchorUtils.ts';
import {
  adjacentPairs,
  getIndent,
  linesInsideTokens,
  lineTerminatorOf,
  type Located,
  sameLine,
} from '../../utils/layoutUtils.ts';
import {
  createRule,
  type Fixer,
  isDirective,
  mustFind,
  optionsOf,
  rangeOf,
  type RuleNode,
  type SourceCode,
} from '../../utils/ruleUtils.ts';

import type { AST, Rule } from 'eslint';

interface ProgramNode {
  type: 'Program';
}

type ProgramEntry = Extract<RuleNode, ProgramNode>['body'][number];

// svelte-eslint-parser holds a `<script>`'s statements here, not in `Program.body`.
interface ScriptElement {
  body: ProgramEntry[];
}

interface TypeCut {
  node: ProgramEntry;
  startLine: number;
  text: string;
  removeRange: [number, number];
  isMovable: boolean;
}

interface Neighbours {
  previous: ProgramEntry;
  // The nearest statement above that no fix moves.
  kept: ProgramEntry;
  next: ProgramEntry | undefined;
}

type CommentToken = ReturnType<SourceCode['getCommentsBefore']>[number];

interface InterfaceOrderOptions {
  trimBlankLines: boolean;
}

// An editor leaves this in a blank line, and a move would carry it along. The lookahead keeps a CRLF line ending.
const WHITESPACE_LINE = /^[\t ]+(?=\r?$)/u;

// What a line break alone does not separate from the statement above.
const CONTINUES_STATEMENT = /^(?:[(/[`]|[+\-<]$)/u;

const startLineOf = (node: Located): number => {
  return mustFind(node.loc).start.line;
};

const TYPE_DECLARATION_TYPES = new Set(['TSInterfaceDeclaration', 'TSTypeAliasDeclaration']);

const isTypeDeclaration = (node: ProgramEntry): boolean => {
  if (TYPE_DECLARATION_TYPES.has(node.type)) {
    return true;
  }

  if (node.type === 'ExportNamedDeclaration') {
    const { declaration } = node;
    const hasDeclaration = declaration?.type && TYPE_DECLARATION_TYPES.has(declaration.type);
    return Boolean(hasDeclaration);
  }

  return false;
};

const findHeaderEndIndex = (body: ProgramEntry[]): number => {
  return body
    .findLastIndex((statement) => {
      return statement.type === 'ImportDeclaration' || isDirective(statement);
    });
};

const findFirstRuntimeIndex = (body: ProgramEntry[], afterIndex: number): number => {
  return body
    .findIndex((entry, index) => {
      return index > afterIndex && !isTypeDeclaration(entry);
    });
};

const findInsertionIndex = (headerEndIndex: number, firstRuntimeIndex: number): number => {
  return Math.max(headerEndIndex, firstRuntimeIndex - 1);
};

const lastTokenOf = (sourceCode: SourceCode, node: ProgramEntry): AST.Token => {
  const last = sourceCode.getLastToken(node);

  return mustFind(last);
};

// The parser gives a `;` that opens a later line to the statement above it, where it guards the one below.
const endTokenOf = (sourceCode: SourceCode, node: ProgramEntry): AST.Token => {
  const last = lastTokenOf(sourceCode, node);
  const lookup = sourceCode.getTokenBefore(last);
  const before = mustFind(lookup);

  return last.value === ';' && !sameLine(before, last) ? before : last;
};

// Cutting at the declaration's own end would leave its trailing note for the next statement.
const trailingNoteOf = (sourceCode: SourceCode, endToken: AST.Token): CommentToken | undefined => {
  const [note] = sourceCode.getCommentsAfter(endToken);

  return sameLine(endToken, note) ? note : undefined;
};

// Whether the statements around a cut would run together without a `;` between them.
const needsSemicolon = (sourceCode: SourceCode, node: ProgramEntry, { kept, next }: Neighbours): boolean => {
  if (!next || lastTokenOf(sourceCode, kept).value === ';') {
    return false;
  }

  const lookup = sourceCode.getFirstToken(next);
  const nextToken = mustFind(lookup);

  return sameLine(node, nextToken) || CONTINUES_STATEMENT.test(nextToken.value);
};

// Cut from the end of the previous entry, so the blank line goes and a trailing note above stays.
const cutFor = (sourceCode: SourceCode, typeNode: ProgramEntry, neighbours: Neighbours): TypeCut => {
  const { previous } = neighbours;
  const previousEndLine = mustFind(previous.loc).end.line;
  const between = sourceCode.getCommentsBefore(typeNode);

  const firstOwned = between
    .find((comment) => {
      return startLineOf(comment) > previousEndLine;
    });
  const staysBehind = between
    .filter((comment) => {
      return startLineOf(comment) <= previousEndLine;
    });
  const lastRetained = staysBehind.at(-1);

  const [startPos] = rangeOf(firstOwned ?? typeNode);
  const endToken = endTokenOf(sourceCode, typeNode);
  const note = trailingNoteOf(sourceCode, endToken);
  const leavesGuard = endToken !== lastTokenOf(sourceCode, typeNode);
  const leavesOwnSemicolon = !leavesGuard && needsSemicolon(sourceCode, typeNode, neighbours);
  const [, noteEnd] = rangeOf(note ?? endToken);
  const endPos = leavesOwnSemicolon ? endToken.range[0] : noteEnd;

  const cut: TypeCut = {
    node: typeNode,
    startLine: sourceCode.getLocFromIndex(startPos).line,
    text: sourceCode.text.slice(startPos, endPos),
    removeRange: [rangeOf(lastRetained ?? previous)[1], endPos],
    // With no `;` of its own to leave, or a note behind it, the move would change what the file means.
    isMovable: !leavesOwnSemicolon || (endToken.value === ';' && !note),
  };

  return cut;
};

// `typeof` is safe to move too: TypeScript resolves type positions lazily.
const cutsFor = (sourceCode: SourceCode, body: ProgramEntry[], firstRuntimeIndex: number): TypeCut[] => {
  // With no runtime statement the index is -1, which leaves one entry and so no pair.
  const fromRuntime = body.slice(firstRuntimeIndex);
  const pairs = [...adjacentPairs(fromRuntime)];

  return pairs
    .flatMap(([previous, candidate], index) => {
      if (!isTypeDeclaration(candidate)) {
        return [];
      }

      const above = fromRuntime.slice(0, index + 1);
      const kept = above
        .findLast((entry) => {
          return !isTypeDeclaration(entry);
        });

      const neighbours: Neighbours = {
        previous,
        kept: mustFind(kept),
        next: fromRuntime[index + 2],
      };

      return cutFor(sourceCode, candidate, neighbours);
    });
};

// Between two statements, anything but comments and whitespace is markup.
const isMarkupBetween = (sourceCode: SourceCode, previous: ProgramEntry, entry: ProgramEntry): boolean => {
  const comments = sourceCode.getCommentsBefore(entry);
  const stops = [
    previous,
    ...comments,
    entry,
  ];
  const pairs = [...adjacentPairs(stops)];

  return pairs
    .some(([before, after]) => {
      const gap = sourceCode.text.slice(rangeOf(before)[1], rangeOf(after)[0]);

      return /\S/u.test(gap);
    });
};

// vue-eslint-parser joins `<script>` and `<script setup>` into one `Program.body`; a move stays in its block.
const scriptBlocksOf = (sourceCode: SourceCode, body: ProgramEntry[]): ProgramEntry[][] => {
  const blocks: ProgramEntry[][] = [];
  let current: ProgramEntry[] = [];

  for (const [index, entry] of body.entries()) {
    const previous = body[index - 1];

    if (previous && isMarkupBetween(sourceCode, previous, entry)) {
      blocks.push(current);
      current = [];
    }

    current.push(entry);
  }

  blocks.push(current);

  return blocks;
};

export const interfaceOrder = createRule('interface-order', {
  meta: {
    type: 'layout',
    docs: {
      language: 'typescript',
      // Comment placement is a judgement call, so the fix is `reorder`.
      recommended: true,
      fixShape: 'reorder',
      description: 'Keep top-level interfaces and type aliases together, after imports and before runtime code.',
    },
    fixable: 'code',
    messages: {
      moveAfterImports:
        'Top-level type/interface declarations must be placed after imports, before runtime code.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          trimBlankLines: {
            type: 'boolean',
            default: true,
          },
        },
        additionalProperties: false,
      },
    ],
  },
  create: (context) => {
    const { sourceCode } = context;
    const eol = lineTerminatorOf(sourceCode);
    const trimBlankLines = optionsOf<InterfaceOrderOptions>(context).trimBlankLines ?? true;

    const insideTokens = linesInsideTokens(sourceCode);

    // A line inside a token is content: a template literal type keeps its whitespace lines.
    const movedText = ({ startLine, text }: TypeCut): string => {
      if (!trimBlankLines) {
        return text;
      }

      return text
        .split('\n')
        .map((line, index) => {
          return insideTokens.has(startLine + index) ? line : line.replace(WHITESPACE_LINE, '');
        })
        .join('\n');
    };

    const check = (body: ProgramEntry[]): void => {
      const [firstStatement] = body;
      const headerEndIndex = findHeaderEndIndex(body);
      const firstRuntimeIndex = findFirstRuntimeIndex(body, headerEndIndex);
      const cuts = cutsFor(sourceCode, body, firstRuntimeIndex);
      const [firstCut] = cuts;

      if (!firstCut) {
        return;
      }

      const insertAfterNode = body[findInsertionIndex(headerEndIndex, firstRuntimeIndex)];

      const isFixable = cuts
        .every(({ isMovable }) => {
          return isMovable;
        });

      const moveCuts = function* (fixer: Fixer): IterableIterator<Rule.Fix> {
        // A cut means a runtime statement exists, so the list has a first statement.
        const first = mustFind(firstStatement);
        const indent = getIndent(sourceCode, first);
        const joinedTypes = cuts
          .map(movedText)
          .join(`${eol}${eol}${indent}`);

        if (insertAfterNode) {
          const endToken = endTokenOf(sourceCode, insertAfterNode);
          const anchor = trailingNoteOf(sourceCode, endToken) ?? endToken;
          const anchorRange = rangeOf(anchor);

          yield fixer.insertTextAfterRange(anchorRange, `${eol}${eol}${indent}` + joinedTypes);
        }
        else {
          const { position, isUnderHeader } = topAnchorOf(sourceCode, first);
          const gap = isUnderHeader ? `${eol}${indent}` : '';

          yield fixer.insertTextBeforeRange([position, position], gap + joinedTypes + `${eol}${eol}${indent}`);
        }

        for (const { removeRange } of cuts) {
          yield fixer.removeRange(removeRange);
        }
      };

      context.report({
        node: firstCut.node,
        messageId: 'moveAfterImports',
        fix: isFixable ? moveCuts : null,
      });
    };

    const visitors: Rule.RuleListener = {
      // Intersecting the node union with a `body` shape distributes and needs a cast to undo.
      'Program:exit': (node) => {
        for (const block of scriptBlocksOf(sourceCode, node.body)) {
          check(block);
        }
      },

      'SvelteScriptElement:exit': (node: ScriptElement) => {
        check(node.body);
      },
    };

    return visitors;
  },
});
