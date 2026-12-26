import ts from 'typescript';

import {
  EFFECT_KINDS,
  FRESH_KINDS,
  LOGICAL,
  SPREADS,
} from '../constants';

import {
  exportOf,
  localsOf,
  resolved,
  type Sources,
} from './bindingUtils';
import {
  copyOf,
  type Edit,
  editOf,
  fitted,
  plain,
  refusal,
  reindented,
  sliced,
  type Written,
  writtenWith,
} from './editUtils';
import {
  actsIn,
  isDeclared,
  type Proof,
  pureCheck,
} from './effectUtils';
import {
  declarationOf,
  referencesTo,
  resolvedAt,
} from './scopeUtils';
import {
  collect,
  expressionOf,
  indentOf,
  isAsync,
  isBefore,
  isReference,
  isValueMember,
  isWithin,
  isWritten,
  keyOf,
  memberIn,
  type Span,
  spanOf,
  textOf,
  unparen,
  valueOf,
} from './sourceUtils';
import { isImport, landedCheck } from './stepUtils';

// A value's text, and the indentation its first line was written at.
interface Inlined {
  value: Written;
  from: string;
}

type ArgumentKind = 'effect' | 'stable' | 'mutable';

// What the option's code receives in place of a parameter, in the order the base passes it.
export interface Passed {
  declaration: ts.ParameterDeclaration | ts.BindingElement;
  kind: ArgumentKind;
  shown: ts.Node;
}

interface EffectRead {
  passed: Passed;
  read: ts.Identifier;
}

// The value an option exports under a binding, undefined for a type or a declaration with none.
export const exportedValue = (sources: Sources, local: string): ts.Expression | undefined => {
  const exported = resolved(sources, local);
  const initializer = ts.isVariableDeclaration(exported) ? exported.initializer : undefined;

  return initializer === undefined ? undefined : valueOf(initializer);
};

// An async function answers a promise of what it returns, so what it returns cannot stand in for the call.
const syncCheck = (arrow: ts.ArrowFunction): void => {
  if (isAsync(arrow)) {
    throw refusal(arrow, 'An async option function answers a promise, so it is never inlined as what it returns');
  }
};

// The arrow an option exports under a binding, async or not.
export const functionOf = (sources: Sources, local: ts.Identifier): ts.ArrowFunction => {
  const value = exportedValue(sources, local.text);

  if (value === undefined || !ts.isArrowFunction(value)) {
    throw refusal(local, 'An option export called or rendered here must be an arrow function');
  }

  return value;
};

export const arrowOf = (sources: Sources, local: ts.Identifier): ts.ArrowFunction => {
  const value = functionOf(sources, local);

  syncCheck(value);

  return value;
};

// What a function answers: its expression body, or the one expression its block returns.
export const returnedOf = (arrow: ts.ArrowFunction): ts.Expression => {
  if (!ts.isBlock(arrow.body)) {
    return arrow.body;
  }

  const [only, ...more] = arrow.body.statements;
  const answer = only !== undefined && ts.isReturnStatement(only) ? only.expression : undefined;

  if (answer === undefined || more.length > 0) {
    throw refusal(arrow, 'A function inlined as an expression must only return one');
  }

  return answer;
};

// An argument must not read a name the option's own code binds around a read of its parameter: it would read that.
export const captureCheck = (
  checker: ts.TypeChecker,
  inner: ts.Node,
  given: ReadonlyMap<ts.Declaration, ts.Expression>,
): void => {
  const captured = [...given.entries()]
    .flatMap(([declaration, argument]) => {
      const sites = referencesTo(checker, declaration, inner);
      const reads = collect(argument, ts.isIdentifier).filter(isReference);

      return reads
        .filter((read) => {
          return sites
            .some((site) => {
              const found = resolvedAt(checker, read, site);

              return found !== undefined && isWithin(found, inner);
            });
        });
    })
    .at(0);

  if (captured !== undefined) {
    throw refusal(captured, `"${captured.text}" is also bound inside the option's code, which would capture it`);
  }
};

// Of code proven to act on nothing, a call, read or spread still reads what other code may write.
const isRead = (node: ts.Node): node is ts.Node => {
  return EFFECT_KINDS.has(node.kind);
};

// A node that makes a value of its own each time it runs.
const isFresh = (node: ts.Node): node is ts.Node => {
  return FRESH_KINDS.has(node.kind);
};

// The nodes under a node that pass a test, without looking into a function, which runs only when called.
const heldIn = <TNode extends ts.Node>(node: ts.Node, test: (node: ts.Node) => node is TNode): TNode[] => {
  const held: TNode[] = test(node) ? [node] : [];

  if (!ts.isFunctionLike(node)) {
    node
      .forEachChild((child) => {
        held.push(...heldIn(child, test));
      });
  }

  return held;
};

// A `let` or `var`, or a parameter something assigns to.
const isWritable = (checker: ts.TypeChecker, read: ts.Identifier): boolean => {
  const declaration = declarationOf(checker, read);

  if (declaration === undefined) {
    return false;
  }

  const holder = ts.isBindingElement(declaration) ? ts.walkUpBindingElementsAndPatterns(declaration) : declaration;

  if (ts.isVariableDeclaration(holder)) {
    return (ts.getCombinedNodeFlags(holder) & ts.NodeFlags.Const) === 0;
  }

  const reads = referencesTo(checker, declaration, declaration.getSourceFile());

  return ts.isParameter(holder) && reads.some(isWritten);
};

// A name imported from a module neither held, where it is a `const`, nor declared: the module may assign to it later,
// and every read takes what it holds by then.
const isLive = ({ checker, sources }: Proof, read: ts.Identifier): boolean => {
  const declaration = declarationOf(checker, read);
  const isLocal = declaration !== undefined && !isImport(declaration);
  const entry = isLocal
    ? undefined
    : sources.imports
        .find((candidate) => {
          return localsOf(candidate).includes(read.text);
        });

  if (entry === undefined || entry.namespaceName === read.text) {
    return false;
  }

  const module = sources.held.get(entry.specifier);
  const exported = module && exportOf(module, entry.names.get(read.text));
  const isConstant = exported !== undefined && (ts.getCombinedNodeFlags(exported) & ts.NodeFlags.Const) !== 0;

  return !isConstant && !isDeclared([...sources.plainData, ...sources.pureCalls], entry.specifier);
};

// The reads a node makes as it runs of what another module may assign to later.
const liveReadsIn = (proof: Proof, node: ts.Node): ts.Identifier[] => {
  return heldIn(node, ts.isIdentifier)
    .filter((read) => {
      return isReference(read) && isLive(proof, read);
    });
};

// How an argument can change by moving: by running its effect, or by reading what other code may write.
export const kindOf = (proof: Proof, argument: ts.Expression): ArgumentKind => {
  const { checker } = proof;
  const acting = actsIn(proof, argument);

  if (acting.length > 0) {
    return 'effect';
  }

  const isMutable = heldIn(argument, isRead).length > 0 || heldIn(argument, ts.isIdentifier)
    .some((read) => {
      return isWritable(checker, read) || (isReference(read) && isLive(proof, read));
    });

  return isMutable ? 'mutable' : 'stable';
};

// Whether the option's code may run a read later, or more than once; with `isSkippable`, or not at all.
const isDeferred = (node: ts.Node, inner: ts.Node, isSkippable: boolean): boolean => {
  if (node === inner) {
    return false;
  }

  const { parent } = node;
  const isBranch = ts.isConditionalExpression(parent) && parent.condition !== node;
  const isRight = ts.isBinaryExpression(parent) && parent.right === node && LOGICAL.has(parent.operatorToken.kind);
  const isTail = ts.isOptionalChain(parent) && parent.expression !== node;

  // A class runs its decorators as it is declared.
  const isEnclosed = !ts.isDecorator(node) && (ts.isFunctionLike(parent) || ts.isClassLike(parent));
  const isSkipped = isBranch || isRight || isTail;

  if (isEnclosed || (isSkippable && isSkipped)) {
    return true;
  }

  return isDeferred(parent, inner, isSkippable);
};

// The first thing of the option's code not proven to act on nothing that runs before a read, as code runs left to
// right.
const effectBefore = (proof: Proof, read: ts.Node, inner: ts.Node): ts.Node | undefined => {
  return actsIn(proof, inner)
    .find((effect) => {
      return isBefore(effect, read);
    });
};

// An argument with an effect runs where the call did only when it is read once, then, after nothing that may act.
const effectRead = (proof: Proof, inner: ts.Node, passed: Passed): ts.Identifier => {
  const reads = referencesTo(proof.checker, passed.declaration, inner);
  const name = textOf(passed.declaration.name);
  const [only] = reads;

  if (only === undefined || reads.length > 1) {
    const count = String(reads.length);

    throw refusal(passed.shown, `An argument with an effect must be read once, and "${name}" is read ${count} times`);
  }

  if (isDeferred(only, inner, true)) {
    throw refusal(passed.shown, `An argument with an effect must run where the call did, and "${name}" is read later`);
  }

  const before = effectBefore(proof, only, inner);

  if (before !== undefined) {
    throw refusal(before, `An argument with an effect must run first, and "${name}" is read after this, which may act`);
  }

  const [live] = liveReadsIn(proof, inner)
    .filter((read) => {
      return isBefore(read, only);
    });

  if (live !== undefined) {
    throw refusal(live, `An argument with an effect must run before "${live.text}" is read, which it may change`);
  }

  return only;
};

/**
 * Arguments run before the option's code, in the order passed. One with an effect is inlined only where it is read
 * once, not deferred, after code proven to act on nothing; one that reads what may be written, only where nothing
 * could have written it yet.
 */
export const effectCheck = (proof: Proof, inner: ts.Node, passed: readonly Passed[]): void => {
  const { checker } = proof;
  const effects = passed
    .flatMap((each): EffectRead[] => {
      if (each.kind !== 'effect') {
        return [];
      }

      const found: EffectRead[] = [
        {
          passed: each,
          read: effectRead(proof, inner, each),
        },
      ];

      return found;
    });
  const isOrdered = effects
    .every((effect, at) => {
      const previous = effects[at - 1];

      return previous === undefined || isBefore(previous.read, effect.read);
    });

  if (!isOrdered) {
    throw refusal(inner, 'Arguments with an effect are read in another order than they are passed');
  }

  for (const [index, each] of passed.entries()) {
    const reads = each.kind === 'mutable' ? referencesTo(checker, each.declaration, inner) : [];
    const earlier = new Set(passed.slice(0, index));
    const isMoved = reads
      .some((read) => {
        const isPast = effects
          .some((effect) => {
            return earlier.has(effect.passed) !== isBefore(effect.read, read);
          });

        return isPast || isDeferred(read, inner, false) || effectBefore(proof, read, inner) !== undefined;
      });

    if (isMoved) {
      const name = textOf(each.declaration.name);
      const reason = `An argument that may be written must be read before anything can write it, and "${name}" is not`;

      throw refusal(each.shown, reason);
    }
  }
};

// One edit per read of a parameter, each taking the argument's text, `own` as the base writes it.
export const substitutions = (
  checker: ts.TypeChecker,
  inner: ts.Node,
  declaration: ts.ParameterDeclaration | ts.BindingElement,
  argument: ts.Expression,
  own: Written,
): Edit[] => {
  const reads = referencesTo(checker, declaration, inner);

  if (ts.isIdentifier(argument) && argument.text === textOf(declaration.name)) {
    return [];
  }

  return reads
    .map((read) => {
      const value = fitted(read, argument, own);
      const span = spanOf(read);

      return editOf(span, value);
    });
};

// A call's value: the function's returned expression with each parameter replaced by its argument.
const calledWith = (
  checker: ts.TypeChecker,
  sources: Sources,
  arrow: ts.ArrowFunction,
  call: ts.CallExpression,
): Inlined => {
  const returned = returnedOf(arrow);
  const offset = returned.getStart();

  landedCheck(checker, sources, arrow, returned, call);

  const reason = 'An argument the option takes no parameter for must have no effect, and none may be spread';
  const extra = refusal(call, reason);

  if (call.arguments.some(ts.isSpreadElement)) {
    throw extra;
  }

  const pairs = arrow.parameters
    .map((parameter, index) => {
      const argument = call.arguments[index];
      const isPlain = parameter.initializer === undefined && parameter.dotDotDotToken === undefined;

      if (!ts.isIdentifier(parameter.name) || !isPlain || argument === undefined) {
        throw refusal(call, 'Every parameter must be a plain name with an argument');
      }

      const pair: [ts.ParameterDeclaration, ts.Expression] = [parameter, argument];

      return pair;
    });
  const given = new Map<ts.Declaration, ts.Expression>(pairs);
  const proof: Proof = {
    checker,
    sources,
    given,
  };

  for (const argument of call.arguments.slice(arrow.parameters.length)) {
    pureCheck(proof, argument, extra);
  }

  const passed = pairs
    .map(([parameter, argument]) => {
      const each: Passed = {
        declaration: parameter,
        kind: kindOf(proof, argument),
        shown: argument,
      };

      return each;
    });

  captureCheck(checker, returned, given);
  effectCheck(proof, returned, passed);

  const edits = pairs
    .flatMap(([parameter, argument]) => {
      const own = copyOf(argument);

      return substitutions(checker, returned, parameter, argument, own);
    })
    .map((edit) => {
      const moved: Edit = {
        ...edit,
        start: edit.start - offset,
        end: edit.end - offset,
      };

      return moved;
    });
  const written = plain(textOf(returned));
  const filled = writtenWith(written, edits);
  const parsed = expressionOf(filled.insert);
  const expression = unparen(parsed);
  // `expressionOf` reads the text inside `(...)`, one character on.
  const span: Span = {
    start: expression.getStart() - 1,
    end: expression.getEnd() - 1,
  };
  const own = sliced(filled, span);
  const origin = unparen(returned);

  const inlined: Inlined = {
    value: fitted(call, expression, own),
    from: indentOf(origin.getSourceFile().text, origin),
  };

  return inlined;
};

// A value's text in place of a node, its later lines moved to the indentation of the line it lands on.
const landed = (text: string, replaced: ts.Node, { value, from }: Inlined): Edit[] => {
  const to = indentOf(text, replaced);
  const moved = reindented(value, from, to);
  const span = spanOf(replaced);
  const edits = [editOf(span, moved)];

  return edits;
};

// An option's own value as it is written, ready to land where it is read.
const written = (replaced: ts.Node, value: ts.Expression): Inlined => {
  const own = plain(textOf(value));
  const inlined: Inlined = {
    value: fitted(replaced, value, own),
    from: indentOf(value.getSourceFile().text, value),
  };

  return inlined;
};

export const inlineCall = (
  text: string,
  sources: Sources,
  local: ts.Identifier,
  call: ts.CallExpression,
  checker: ts.TypeChecker,
): Edit[] => {
  const arrow = arrowOf(sources, local);
  const value = calledWith(checker, sources, arrow, call);

  return landed(text, call, value);
};

const tableOf = (
  sources: Sources,
  owner: ts.Identifier,
  access: ts.PropertyAccessExpression,
): ts.ObjectLiteralExpression => {
  const table = exportedValue(sources, owner.text);

  if (table === undefined || !ts.isObjectLiteralExpression(table)) {
    throw refusal(access, 'An option export read by member must be an object literal');
  }

  return table;
};

// What a table evaluates as it is made, less the value of the member read.
const partsBeside = (table: ts.ObjectLiteralExpression, value: ts.Expression): ts.Expression[] => {
  return table.properties
    .flatMap((property) => {
      const key = property.name !== undefined && ts.isComputedPropertyName(property.name)
        ? [property.name.expression]
        : [];
      const spread = ts.isSpreadAssignment(property) ? [property.expression] : [];
      const own = ts.isPropertyAssignment(property) ? [property.initializer] : [];

      return key.concat(spread, own);
    })
    .filter((part) => {
      return !isWithin(value, part);
    });
};

const memberOf = (
  table: ts.ObjectLiteralExpression,
  owner: ts.Identifier,
  access: ts.PropertyAccessExpression,
): ts.Expression => {
  const name = access.name.text;
  const member = memberIn(table, name);

  if (member === undefined) {
    throw refusal(access, `The option's "${owner.text}" has no member "${name}"`);
  }

  if (!isValueMember(member) || keyOf(member) !== name) {
    const through = 'a spread, a computed key, a method or an accessor';

    throw refusal(access, `The option's "${owner.text}" may give "${name}" through ${through}`);
  }

  return ts.isPropertyAssignment(member) ? valueOf(member.initializer) : member.name;
};

// An option computes its value once, as it loads: a value made anew where it lands can land once, unless a spread only
// copies its members out.
const freshCheck = (sources: Sources, value: ts.Expression, site: ts.Node): void => {
  if (SPREADS.has(site.parent.kind) || heldIn(value, isFresh).length === 0) {
    return;
  }

  const isTwice = [...sources.landed]
    .some((other) => {
      return isWithin(other, value) || isWithin(value, other);
    });

  if (isTwice) {
    throw refusal(site, 'An object, array or function an option exports is read twice, and would be two values');
  }

  sources.landed.add(value);
};

// Only the member read lands, so the others must do nothing when left out.
const besideCheck = (
  proof: Proof,
  table: ts.ObjectLiteralExpression,
  value: ts.Expression,
  access: ts.PropertyAccessExpression,
): void => {
  for (const part of partsBeside(table, value)) {
    pureCheck(proof, part, refusal(access, 'A member beside the one read must have no effect'));
  }
};

// An import an option exports is read as the option loads, so code that may assign to it must not run before the read.
const loadedCheck = (proof: Proof, value: ts.Expression, site: ts.Node): void => {
  const [live] = liveReadsIn(proof, value);
  const file = site.getSourceFile();
  const isLater = isDeferred(site, file, false) || effectBefore(proof, site, file) !== undefined;

  if (live !== undefined && isLater) {
    const reason = `"${live.text}" is imported where the engine cannot see it stay the same, and is read later here`;

    throw refusal(site, `${reason}: give the engine that module, or declare it plain data`);
  }
};

export const inlineMember = (
  text: string,
  sources: Sources,
  local: ts.Identifier,
  access: ts.PropertyAccessExpression,
  checker: ts.TypeChecker,
): Edit[] => {
  const table = tableOf(sources, local, access);
  const value = memberOf(table, local, access);
  const call = access.parent;

  if (isWritten(access)) {
    throw refusal(access.parent, 'An option member can be read, never written');
  }

  const proof: Proof = {
    checker,
    sources,
    given: new Map(),
  };

  if (ts.isCallExpression(call) && call.expression === access) {
    if (!ts.isArrowFunction(value)) {
      throw refusal(access, 'A member called here must be an arrow function');
    }

    syncCheck(value);
    besideCheck(proof, table, value, access);

    const answer = calledWith(checker, sources, value, call);

    return landed(text, call, answer);
  }

  pureCheck(proof, value, refusal(access, 'A member read as a value must have no effect'));
  besideCheck(proof, table, value, access);
  landedCheck(checker, sources, value, value, access);
  freshCheck(sources, value, access);
  loadedCheck(proof, value, access);

  const read = written(access, value);

  return landed(text, access, read);
};

export const inlineValue = (
  text: string,
  sources: Sources,
  local: ts.Identifier,
  checker: ts.TypeChecker,
): Edit[] => {
  const value = exportedValue(sources, local.text);
  const proof: Proof = {
    checker,
    sources,
    given: new Map(),
  };

  const reason = 'An option export read as a value must be a constant with no effect, never written';
  const refused = refusal(local.parent, reason);

  if (value === undefined || isWritten(local)) {
    throw refused;
  }

  pureCheck(proof, value, refused);

  landedCheck(checker, sources, value, value, local);
  freshCheck(sources, value, local);
  loadedCheck(proof, value, local);

  const read = written(local, value);

  return landed(text, local, read);
};
