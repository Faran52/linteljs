import { sameLine } from './layoutUtils.ts';
import {
  mustFind,
  type Ranged,
  rangeOf,
  type SourceCode,
} from './ruleUtils.ts';

export interface TopAnchor {
  position: number;
  isUnderHeader: boolean;
}

type CommentToken = ReturnType<SourceCode['getCommentsBefore']>[number];

// Loose enough for an ESTree statement and for a rule's node.
interface Statement extends Ranged {
  declaration?: object | null | undefined;
}

// `ClassDeclaration.decorators` is absent from ESLint's ESTree types.
interface Decorated {
  decorators: Ranged[];
}

// Each of these acts from the top of the file, or on every line below it.
const FILE_DIRECTIVE = /^\s*(?:@ts-(?:no)?check\b|eslint-(?:disable|enable)(?:\s|$))|^\/\s*<|@(?:jest-|jsx|vitest-)/u;

const FILE_TAG = /@(?:copyright|file|fileoverview|licen[cs]e|module|packageDocumentation|preserve)\b/iu;

const LICENCE = /copyright\s+(?:\(c\)|©|\d)|SPDX-License-Identifier/iu;

const hasDecorators = (node: object): node is Decorated => {
  return 'decorators' in node;
};

// A decorator written before `export` sits outside the export's range, and text inserted there detaches it.
const decoratorsOf = ({ declaration }: Statement): Ranged[] => {
  return declaration && hasDecorators(declaration) ? declaration.decorators : [];
};

const statementStartOf = (statement: Statement): number => {
  const starts = [statement, ...decoratorsOf(statement)]
    .map((located) => {
      return rangeOf(located)[0];
    });

  return Math.min(...starts);
};

const isFileDirective = ({ type, value }: CommentToken): boolean => {
  const kind: string = type;

  return kind === 'Shebang' || FILE_DIRECTIVE.test(value);
};

// A blank line, or the markup between two scripts.
const isDetached = (sourceCode: SourceCode, comment: Ranged, next: Ranged): boolean => {
  const gap = sourceCode.text.slice(rangeOf(comment)[1], rangeOf(next)[0]);

  return /\n\s*\n|\S/u.test(gap);
};

// Below what heads the file, above the comments of the first statement.
export const topAnchorOf = (sourceCode: SourceCode, first: Statement): TopAnchor => {
  const firstStart = statementStartOf(first);
  const firstToken = mustFind(sourceCode.getTokenByRangeStart(firstStart));
  const previousToken = sourceCode.getTokenBefore(firstToken);
  const leading = sourceCode.getCommentsBefore(firstToken);
  const stops = [...leading, firstToken];
  const licenceIndex = leading
    .findIndex(({ value }) => {
      return value.startsWith('!') || FILE_TAG.test(value) || LICENCE.test(value);
    });

  // A licence in `//` lines runs to the last of them.
  const isLicence = (index: number): boolean => {
    if (licenceIndex === -1 || index <= licenceIndex) {
      return index === licenceIndex;
    }

    return leading
      .slice(licenceIndex, index + 1)
      .every(({ type }) => {
        return type === 'Line';
      });
  };

  const headerIndex = leading
    .findLastIndex((comment, index) => {
      const below = mustFind(stops[index + 1]);

      return isFileDirective(comment)
        || isLicence(index)
        // Behind a directive, on its line.
        || sameLine(previousToken, comment)
        || isDetached(sourceCode, comment, below);
    });
  const header = leading[headerIndex];
  const firstOwned = mustFind(stops[headerIndex + 1]);

  const anchor: TopAnchor = {
    position: rangeOf(firstOwned)[0],
    isUnderHeader: header !== undefined && !isDetached(sourceCode, header, firstOwned),
  };

  return anchor;
};
