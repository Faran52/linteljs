import { isEqual } from 'es-toolkit';
import ts from 'typescript';

import {
  ATTRIBUTE_NAME,
  JSX_BREAK,
  PLAIN_STRING,
  SIMPLIFIED_KINDS,
  TRAILING_COMMA,
} from '../constants';

import {
  applied,
  arrayOf,
  copied,
  copyOf,
  type Edit,
  editOf,
  editOver,
  fitted,
  joined,
  plain,
  refusal,
  reindented,
  separated,
  sliced,
  takenOut,
  type Written,
} from './editUtils';
import {
  collect,
  hasComment,
  indentAt,
  indentOf,
  isPrototype,
  isPure,
  isWritten,
  keyOf,
  leadingIndent,
  linesGone,
  linesOf,
  ownsLines,
  parse,
  type Span,
  spanOf,
  textOf,
  unparen,
} from './sourceUtils';
import { batched, type Candidate } from './stepUtils';

type Rule = (text: string, node: ts.Node) => Edit | undefined;

type JsxParent = ts.JsxElement | ts.JsxFragment;

const BREAK = plain('\n');

const literalOf = (node: ts.Expression): ts.ObjectLiteralExpression | undefined => {
  const value = unparen(node);

  return ts.isObjectLiteralExpression(value) ? value : undefined;
};

// A node's text gone: its lines too when it stood alone on them, else the space that led to it.
const removed = (text: string, node: ts.Node): Edit => {
  const span = spanOf(node);
  const isLed = text.charAt(span.start - 1) === ' ';
  const inline: Span = {
    start: isLed ? span.start - 1 : span.start,
    end: span.end,
  };
  const whole = ownsLines(text, span) ? linesOf(text, span) : inline;

  return takenOut(whole);
};

// Called, a member runs with the literal as `this`, which only an arrow function does not read.
const isThisFree = (node: ts.PropertyAccessExpression, member: ts.ObjectLiteralElementLike): boolean => {
  const { parent } = node;
  const isCallee = (ts.isCallExpression(parent) && parent.expression === node)
    || ts.isTaggedTemplateExpression(parent);

  const isArrow = ts.isPropertyAssignment(member) && ts.isArrowFunction(unparen(member.initializer));

  return !isCallee || isArrow;
};

// `({ a: 1 }).a` is `1`, and a member the literal lacks is `undefined` unless every object inherits it.
const memberRule: Rule = (text, node) => {
  const table = ts.isPropertyAccessExpression(node) ? literalOf(node.expression) : undefined;

  if (!ts.isPropertyAccessExpression(node) || table === undefined || !isPure(table, undefined) || isWritten(node)) {
    return undefined;
  }

  const name = node.name.text;
  const member = table.properties
    .findLast((property) => {
      return keyOf(property) === name;
    });
  const isInherited = Reflect.has(Object.prototype, name) || table.properties.some(isPrototype);

  if (member === undefined) {
    const absent = plain('undefined');

    return isInherited ? undefined : editOver(node, absent);
  }

  if (!isThisFree(node, member)) {
    return undefined;
  }

  const named = ts.isPropertyAssignment(member) ? member.initializer : member;
  const own = copyOf(named);
  const value = ts.isPropertyAssignment(member) ? fitted(node, member.initializer, own) : own;

  return editOver(node, value);
};

// `true ? a : b` is `a`.
const conditionRule: Rule = (text, node) => {
  if (!ts.isConditionalExpression(node)) {
    return undefined;
  }

  const { kind } = unparen(node.condition);

  if (kind !== ts.SyntaxKind.TrueKeyword && kind !== ts.SyntaxKind.FalseKeyword) {
    return undefined;
  }

  const branch = kind === ts.SyntaxKind.TrueKeyword ? node.whenTrue : node.whenFalse;
  const own = copyOf(branch);
  const value = fitted(node, branch, own);

  return editOver(node, value);
};

const attributeOf = (property: ts.ObjectLiteralElementLike): Written | undefined => {
  if (ts.isShorthandPropertyAssignment(property)) {
    const name = copyOf(property.name);

    return joined([
      name,
      plain('={'),
      name,
      plain('}'),
    ]);
  }

  if (!ts.isPropertyAssignment(property)) {
    return undefined;
  }

  const key = property.name;
  const name = ts.isStringLiteral(key) ? key.text : textOf(key);
  const shown = ts.isStringLiteral(key) ? plain(key.text) : copyOf(key);
  const value = property.initializer;
  const isQuotable = ts.isStringLiteral(value) && PLAIN_STRING.test(value.text);

  if (!ATTRIBUTE_NAME.test(name)) {
    return undefined;
  }

  return isQuotable
    ? joined([
        shown,
        plain('="'),
        plain(value.text),
        plain('"'),
      ])
    : joined([
        shown,
        plain('={'),
        copyOf(value),
        plain('}'),
      ]);
};

// `{...{ a: 1 }}` is `a={1}`: the same attributes, in the same place and order.
const spreadAttributeRule: Rule = (text, node) => {
  const table = ts.isJsxSpreadAttribute(node) ? literalOf(node.expression) : undefined;

  if (table === undefined) {
    return undefined;
  }

  const written = table.properties
    .map(attributeOf)
    .filter((attribute) => {
      return attribute !== undefined;
    });

  if (written.length !== table.properties.length) {
    return undefined;
  }

  if (written.length === 0) {
    return removed(text, node);
  }

  const span = spanOf(node);
  const gap = ownsLines(text, span) ? `\n${indentAt(text, span.start)}` : ' ';
  const spread = separated(written, gap);

  return editOf(span, spread);
};

// An absent attribute and one that is `undefined` read the same, unless an earlier one would show through. After a
// spread it decides which value wins, so it is refused rather than kept or dropped.
const undefinedAttributeRule: Rule = (text, node) => {
  if (!ts.isJsxAttribute(node) || node.initializer === undefined || !ts.isJsxExpression(node.initializer)) {
    return undefined;
  }

  const value = node.initializer.expression;
  const siblings = node.parent.properties;
  const earlier = siblings.slice(0, siblings.indexOf(node));
  const isUndefined = value !== undefined && ts.isIdentifier(value) && value.text === 'undefined';

  if (isUndefined && earlier.some(ts.isJsxSpreadAttribute)) {
    const reason = 'An attribute set to undefined after a spread overrides the spread, so it cannot be removed';

    throw refusal(node, reason);
  }

  const isShadowing = earlier
    .some((sibling) => {
      return ts.isJsxAttribute(sibling) && textOf(sibling.name) === textOf(node.name);
    });

  return isUndefined && !isShadowing ? removed(text, node) : undefined;
};

// A property with the comma that follows it.
const withComma = (text: string, node: ts.Node): Span => {
  const end = node.getEnd();
  const span: Span = {
    start: node.getStart(),
    end: text.charAt(end) === ',' ? end + 1 : end,
  };

  return span;
};

// A property gone from its literal, with the comma that set it apart.
const withoutProperty = (text: string, node: ts.SpreadAssignment): Edit => {
  const end = node.getEnd();
  const span = withComma(text, node);
  const isFollowed = span.end > end;

  if (node.parent.properties.length === 1) {
    const empty = plain('{}');

    return editOver(node.parent, empty);
  }

  if (ownsLines(text, span)) {
    const gone = linesGone(text, span);

    return takenOut(gone);
  }

  const inline: Span = isFollowed
    ? {
        start: span.start,
        end: text.charAt(span.end) === ' ' ? span.end + 1 : span.end,
      }
    : {
        start: text.lastIndexOf(',', span.start),
        end,
      };

  return takenOut(inline);
};

// A member another literal can hold as written: no method or accessor, and no `__proto__: p`, which sets the prototype.
const isCopyable = (property: ts.ObjectLiteralElementLike): boolean => {
  const isValue = ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property);

  return (isValue || ts.isSpreadAssignment(property)) && !isPrototype(property);
};

// `{ ...{ a: 1 } }` is `{ a: 1 }`, and `...{}` is nothing.
const spreadPropertyRule: Rule = (text, node) => {
  if (!ts.isSpreadAssignment(node)) {
    return undefined;
  }

  const table = literalOf(node.expression);

  if (!table?.properties.every(isCopyable)) {
    return undefined;
  }

  if (table.properties.length === 0) {
    return withoutProperty(text, node);
  }

  const span = withComma(text, node);
  const braces: Span = {
    start: table.getStart() + 1,
    end: table.getEnd() - 1,
  };
  const inner = copied(text, braces);

  // Alone on its lines, a literal written over several lines keeps them, comments and blank lines too.
  if (ownsLines(text, span) && inner.insert.startsWith('\n')) {
    const to = indentAt(text, span.start);
    const from = leadingIndent(inner.insert);
    const trimmed = inner.insert
      .trimEnd()
      .replace(TRAILING_COMMA, '');
    const members: Span = {
      start: 0,
      end: trimmed.length,
    };
    const moved = reindented(sliced(inner, members), from, to);
    const body: Span = {
      start: 1,
      end: moved.insert.length,
    };
    const comma = span.end > node.getEnd() ? ',' : '';
    const lines = linesOf(text, span);

    const kept = sliced(moved, body);
    const closing = plain(`${comma}\n`);
    const lifted = joined([kept, closing]);

    return editOf(lines, lifted);
  }

  const copies = table.properties.map(copyOf);
  const properties = separated(copies, ', ');

  return editOver(node, properties);
};

// The elements of a spread array literal, or undefined when the element is no such spread or one of them is not plain.
const spreadOf = (element: ts.Expression): readonly ts.Expression[] | undefined => {
  const value = ts.isSpreadElement(element) ? unparen(element.expression) : undefined;

  if (value === undefined || !ts.isArrayLiteralExpression(value)) {
    return undefined;
  }

  const isPlain = value.elements
    .every((inner) => {
      return !ts.isSpreadElement(inner) && !ts.isOmittedExpression(inner);
    });

  return isPlain ? value.elements : undefined;
};

// `[...[a], b]` is `[a, b]`.
const spreadElementRule: Rule = (text, node) => {
  if (!ts.isArrayLiteralExpression(node) || node.elements.some(ts.isOmittedExpression) || isWritten(node)) {
    return undefined;
  }

  const elements = node.elements
    .flatMap((element) => {
      return spreadOf(element) ?? element;
    });
  const isSame = elements
    .every((element, index) => {
      return element === node.elements[index];
    });

  if (isSame && elements.length === node.elements.length) {
    return undefined;
  }

  if (hasComment(node)) {
    throw refusal(node, 'An array written from what it spreads may hold no comment, which would be lost');
  }

  const indent = indentOf(text, node);
  const flat = arrayOf(elements, indent);

  return editOver(node, flat);
};

const isJsxParent = (node: ts.Node): node is JsxParent => {
  return ts.isJsxElement(node) || ts.isJsxFragment(node);
};

// What a JSX text renders: a line break and the spaces around it are one space between words, and nothing at an end.
const shownText = (raw: string): string => {
  return raw
    .split(JSX_BREAK)
    .filter((line) => {
      return line !== '';
    })
    .join(' ');
};

// The text a node renders, its elements' own among it: opening a fragment moves none of it past another child.
const shownOf = (parent: JsxParent): string => {
  return collect(parent, ts.isJsxText)
    .map((child) => {
      return shownText(child.text);
    })
    .join('');
};

// A fragment's children in its place; alone on its lines, each line it held moves to the fragment's indentation.
const unwrapped = (text: string, node: ts.JsxFragment): Edit => {
  const span = spanOf(node);
  const children: Span = {
    start: node.openingFragment.getEnd(),
    end: node.closingFragment.getStart(),
  };

  if (!ownsLines(text, span)) {
    const inner = copied(text, children);

    return editOf(span, inner);
  }

  const to = indentAt(text, span.start);
  const below = text.slice(text.indexOf('\n', children.start), children.end);
  const from = leadingIndent(below);
  // Moved with its tags, so a template written over lines is parsed as one and keeps its text.
  const whole = reindented(copyOf(node), from, to);
  const inside: Span = {
    start: children.start - span.start,
    end: whole.insert.length - node.closingFragment.getWidth(),
  };
  const inner = sliced(whole, inside);
  const pieces = inner.insert.split('\n');
  let at = 0;
  const written = pieces
    .map((line, index) => {
      const kept: Span = {
        start: at,
        end: at + line.length,
      };

      at += line.length + 1;

      return joined([plain(index === 0 ? to : ''), sliced(inner, kept)]);
    })
    .filter((line, index) => {
      const isTag = index === 0 || index === pieces.length - 1;

      return !isTag || line.insert.trim() !== '';
    })
    .map((line) => {
      return joined([line, BREAK]);
    });
  const lines = linesOf(text, span);
  const unwrappedLines = joined(written);

  return editOf(lines, unwrappedLines);
};

// A fragment among an element's children is its own children, kept where that would change what they render.
const fragmentRule: Rule = (text, node) => {
  const { parent } = node;

  if (!ts.isJsxFragment(node) || !isJsxParent(parent)) {
    return undefined;
  }

  const edit = unwrapped(text, node);
  const before = shownOf(parent);
  const start = parent.getStart();
  const file = parse(applied(text, [edit]));
  const after = collect(file, isJsxParent)
    .filter((candidate) => {
      return candidate.getStart() === start;
    })
    .map(shownOf);

  return isEqual(after, [before]) ? edit : undefined;
};

const RULES: readonly Rule[] = [
  memberRule,
  conditionRule,
  spreadAttributeRule,
  undefinedAttributeRule,
  spreadPropertyRule,
  fragmentRule,
  spreadElementRule,
];

const isSimplified = (node: ts.Node): node is ts.Node => {
  return SIMPLIFIED_KINDS.has(node.kind);
};

// The first rule's rewrite of a node.
const rewriteOf = (text: string, node: ts.Node): Edit[] | undefined => {
  for (const rule of RULES) {
    const edit = rule(text, node);

    if (edit !== undefined) {
      const edits = [edit];

      return edits;
    }
  }

  return undefined;
};

// Rewrites of nodes filling wrote or wrote inside, innermost first; code no option touched stays as written.
export const simplifiedOnce = (
  text: string,
  file: ts.SourceFile,
  isTouched: (node: ts.Node) => boolean,
): readonly Edit[] | undefined => {
  const candidates = collect(file, isSimplified)
    .toReversed()
    .filter(isTouched)
    .map((node) => {
      const candidate: Candidate = {
        node,
        edits: () => {
          return rewriteOf(text, node);
        },
      };

      return candidate;
    });

  return batched(text, candidates);
};
