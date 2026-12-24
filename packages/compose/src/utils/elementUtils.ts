import ts from 'typescript';

import { JSX_STRING_ONLY } from '../constants';

import {
  arrowOf,
  captureCheck,
  effectCheck,
  kindOf,
  type Passed,
  returnedOf,
  substitutions,
} from './callUtils';
import {
  applied,
  copied,
  copyOf,
  type Edit,
  editOf,
  patternOf,
  plain,
  refusal,
  reindented,
  sliced,
  type Written,
  writtenWith,
} from './editUtils';
import {
  actsIn,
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
  indentAt,
  indentOf,
  isBefore,
  isPlainElement,
  isReference,
  isWithin,
  leadingIndent,
  linesOf,
  ownsLines,
  reindent,
  type Span,
  spanOf,
  textOf,
  unparen,
} from './sourceUtils';
import { landedCheck } from './stepUtils';

import type { Sources } from './bindingUtils';

type JsxRoot = ts.JsxElement | ts.JsxSelfClosingElement | ts.JsxFragment;

type JsxHead = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

// A text waiting to land on a placeholder, with the indentation it was written at.
interface Placed {
  token: string;
  text: Written;
  origin: string;
}

// A rest binding of a parameter, and the spread that reads it at the site.
interface Rest {
  read: ts.Expression;
  element: ts.BindingElement;
  pattern: ts.ObjectBindingPattern;
  owner: ts.SignatureDeclaration;
}

interface Site {
  head: JsxHead;
  element: ts.JsxElement | ts.JsxSelfClosingElement;
  given: Map<string, ts.Expression>;
  key: ts.JsxAttribute | undefined;
  rest: Rest | undefined;
  // Attributes the rest spread after them may override.
  overridden: Set<string>;
  children: Written;
}

const MARK = '\u0000';

const NOTHING = plain('');

const rootOf = (arrow: ts.ArrowFunction): JsxRoot => {
  const root = unparen(returnedOf(arrow));

  if (!ts.isJsxElement(root) && !ts.isJsxSelfClosingElement(root) && !ts.isJsxFragment(root)) {
    throw refusal(arrow, 'A component inlined as an element must return one element');
  }

  return root;
};

// The props a component reads, each a binding of its pattern.
const wantedOf = (arrow: ts.ArrowFunction): readonly ts.BindingElement[] => {
  const [parameter, ...more] = arrow.parameters;

  if (parameter === undefined) {
    return [];
  }

  const pattern = parameter.name;

  if (more.length > 0 || !ts.isObjectBindingPattern(pattern) || !pattern.elements.every(isPlainElement)) {
    throw refusal(arrow, 'A component inlined as an element must destructure plain props');
  }

  return pattern.elements;
};

const quoted = (text: string): string => {
  const escaped = text
    .replaceAll('\\', '\\\\')
    .replaceAll('\'', '\\\'');

  return `'${escaped}'`;
};

// An attribute's value as an expression: bare is `true`, a string is its literal.
const attributeValue = (attribute: ts.JsxAttribute): ts.Expression => {
  const { initializer } = attribute;

  if (initializer === undefined) {
    return expressionOf('true');
  }

  if (ts.isStringLiteral(initializer) && JSX_STRING_ONLY.test(initializer.text)) {
    throw refusal(attribute, 'An attribute string holding "&" or a line break means another text as a JS string');
  }

  if (ts.isStringLiteral(initializer)) {
    const literal = quoted(initializer.text);

    return expressionOf(literal);
  }

  const value = ts.isJsxExpression(initializer) ? initializer.expression : undefined;

  if (value === undefined) {
    throw refusal(attribute, 'An attribute passed to an option component must be a string or an expression');
  }

  return value;
};

// The rest binding a spread reads, the one thing an option component may be spread.
const restOf = (checker: ts.TypeChecker, head: JsxHead): Rest | undefined => {
  const [spread, ...more] = head.attributes.properties.filter(ts.isJsxSpreadAttribute);

  if (spread === undefined) {
    return undefined;
  }

  if (more.length > 0) {
    throw refusal(head, 'One rest spread at most on an option component');
  }

  const { expression: read } = spread;
  const reason = 'Only a rest binding can be spread onto an option component, and one a parameter destructures';
  const element = declarationOf(checker, read);

  if (element === undefined || !ts.isBindingElement(element)) {
    throw refusal(spread, reason);
  }

  const pattern = element.parent;
  const parameter = pattern.parent;

  if (element.dotDotDotToken === undefined || !ts.isObjectBindingPattern(pattern) || !ts.isParameter(parameter)) {
    throw refusal(spread, reason);
  }

  const rest: Rest = {
    read,
    element,
    pattern,
    owner: parameter.parent,
  };

  return rest;
};

// Each placeholder takes its text, moved to the indentation of the line it lands on; `lead` is the first line's own.
const withPlaced = (body: string, lead: string, placed: readonly Placed[]): Written => {
  const start = plain(lead + body);
  const whole = placed
    .reduce((current, {
      token,
      text,
      origin,
    }) => {
      const at = current.insert.indexOf(token);
      const span: Span = {
        start: at,
        end: at + token.length,
      };

      if (text.insert === '' && ownsLines(current.insert, span)) {
        const lines = linesOf(current.insert, span);
        const gone = editOf(lines, NOTHING);

        return writtenWith(current, [gone]);
      }

      const indent = indentAt(current.insert, at);
      const moved = reindented(text, origin, indent);
      const landed = editOf(span, moved);

      return writtenWith(current, [landed]);
    }, start);
  const own: Span = {
    start: lead.length,
    end: whole.insert.length,
  };

  return sliced(whole, own);
};

const siteOf = (checker: ts.TypeChecker, text: string, head: JsxHead): Site => {
  const element = ts.isJsxOpeningElement(head) ? head.parent : head;
  const attributes = head.attributes.properties.filter(ts.isJsxAttribute);
  const pairs = attributes
    .map((attribute) => {
      const pair: [string, ts.Expression] = [textOf(attribute.name), attributeValue(attribute)];

      return pair;
    });
  const names = pairs
    .map(([name]) => {
      return name;
    });
  const key = attributes
    .find((attribute) => {
      return textOf(attribute.name) === 'key';
    });

  if (new Set(names).size < names.length || names.includes('children')) {
    throw refusal(head, 'An option component takes each attribute once, and its children between its tags');
  }

  const inside: Span = ts.isJsxElement(element)
    ? {
        start: element.openingElement.getEnd(),
        end: element.closingElement.getStart(),
      }
    : {
        start: 0,
        end: 0,
      };
  const children = copied(text, inside);
  const spread = head.attributes.properties.find(ts.isJsxSpreadAttribute);
  const overridden = attributes
    .filter((attribute) => {
      return spread !== undefined && isBefore(attribute, spread);
    })
    .map((attribute) => {
      return textOf(attribute.name);
    });
  const site: Site = {
    head,
    element,
    given: new Map(pairs),
    key,
    rest: restOf(checker, head),
    overridden: new Set(overridden),
    children,
  };

  return site;
};

// The edits a component's root takes, each landing through a placeholder so indentation is settled once.
class Placement {
  public readonly placed: Placed[] = [];

  public readonly edits: Edit[] = [];

  private readonly offset: number;

  public constructor(root: ts.Node) {
    this.offset = root.getStart();
  }

  public put(span: Span, text: Written, origin: string, lead = ''): void {
    const token = `${MARK}${String(this.placed.length)}${MARK}`;

    this.placed.push({
      token,
      text,
      origin,
    });

    const at: Span = {
      start: span.start - this.offset,
      end: span.end - this.offset,
    };

    const marked = plain(lead + token);

    this.edits.push(editOf(at, marked));
  }
}

// An attribute's value carried as the base writes it, or written where the engine spelled it, as for a string.
const ownOf = (site: Site, argument: ts.Expression): Written => {
  const isBase = argument.getSourceFile() === site.head.getSourceFile();
  const spelled = textOf(argument);

  return isBase ? copyOf(argument) : plain(spelled);
};

// Each prop the component reads takes the base's attribute; one the base leaves to its rest binding is noted.
const placeProps = (
  checker: ts.TypeChecker,
  placement: Placement,
  root: JsxRoot,
  wanted: readonly ts.BindingElement[],
  site: Site,
): ts.Identifier[] => {
  const needs: ts.Identifier[] = [];

  for (const element of wanted) {
    const name = textOf(element.name);
    const argument = site.given.get(name);

    if (argument === undefined && site.rest === undefined && name !== 'children') {
      throw refusal(site.head, `The option's component needs "${name}", which the base does not pass`);
    }

    if (site.overridden.has(name)) {
      throw refusal(site.head, `"${name}" is written before the rest spread, which may give the component its own`);
    }

    if (argument !== undefined) {
      const { text } = argument.getSourceFile();
      const origin = indentOf(text, argument);
      const own = ownOf(site, argument);

      for (const edit of substitutions(checker, root, element, argument, own)) {
        placement.put(edit, edit, origin);
      }
    }
    else if (name !== 'children' && ts.isIdentifier(element.name)) {
      needs.push(element.name);
    }
  }

  return needs;
};

// The binding of a component's `children`, when it reads them.
const childrenOf = (wanted: readonly ts.BindingElement[]): ts.BindingElement[] => {
  return wanted
    .filter((element) => {
      return textOf(element.name) === 'children';
    });
};

// The base's children land in the slot, so no binding the option's code makes around it may take one of their reads.
const childrenCheck = (
  checker: ts.TypeChecker,
  root: JsxRoot,
  site: Site,
  slots: readonly ts.JsxExpression[],
): void => {
  const passed = ts.isJsxElement(site.element) ? site.element.children : [];
  const reads = passed
    .flatMap((child) => {
      return collect(child, ts.isIdentifier);
    })
    .filter(isReference);
  const [captured] = slots
    .flatMap((slot) => {
      return reads
        .filter((read) => {
          const found = resolvedAt(checker, read, slot);

          return found !== undefined && isWithin(found, root);
        });
    });

  if (captured !== undefined) {
    const reason = `"${captured.text}" is also bound around {children} in the option's code, which would capture it`;

    throw refusal(captured, reason);
  }
};

const placeChildren = (
  checker: ts.TypeChecker,
  placement: Placement,
  root: JsxRoot,
  wanted: readonly ts.BindingElement[],
  site: Site,
): void => {
  const reads = childrenOf(wanted)
    .flatMap((element) => {
      return referencesTo(checker, element, root);
    });
  const slots = reads
    .map((read) => {
      if (!ts.isJsxExpression(read.parent) || ts.isJsxAttribute(read.parent.parent)) {
        throw refusal(read, 'An option component can only render its children in place');
      }

      return read.parent;
    });
  const { insert } = site.children;
  const lead = insert.length - insert.trimStart().length;
  const kept: Span = {
    start: lead,
    end: Math.max(lead, insert.trimEnd().length),
  };
  const trimmed = sliced(site.children, kept);

  if (trimmed.insert !== '' && slots.length !== 1) {
    throw refusal(site.head, 'The base passes children, so the option component must render {children} once');
  }

  childrenCheck(checker, root, site, slots);

  const origin = leadingIndent(insert);

  for (const slot of slots) {
    placement.put(spanOf(slot), trimmed, origin);
  }
};

// A key belongs to the element the list holds, so it moves to the component's root.
const placeKey = (placement: Placement, root: JsxRoot, site: Site): void => {
  if (site.key === undefined) {
    return;
  }

  if (ts.isJsxFragment(root)) {
    throw refusal(site.head, 'A key needs an element, and the option component returns a fragment');
  }

  const head = ts.isJsxElement(root) ? root.openingElement : root;
  const isKeyed = head.attributes.properties
    .some((attribute) => {
      return ts.isJsxAttribute(attribute) && textOf(attribute.name) === 'key';
    });

  if (isKeyed) {
    throw refusal(site.head, 'The option component\'s root has a key of its own, so the base\'s key has no place');
  }

  const at = head.tagName.getEnd();
  const indent = indentOf(root.getSourceFile().text, root);
  const origin = indentOf(site.key.getSourceFile().text, site.key);
  const lead = textOf(head).includes('\n') ? `\n${indent}  ` : ' ';
  const span: Span = {
    start: at,
    end: at,
  };

  placement.put(span, copyOf(site.key), origin, lead);
};

const ignoredCheck = (proof: Proof, wanted: readonly ts.BindingElement[], site: Site): void => {
  const names = wanted
    .map((element) => {
      return textOf(element.name);
    });
  const dropped = [...site.given.entries()]
    .filter(([name]) => {
      return name !== 'key' && !names.includes(name);
    });

  for (const [name, value] of dropped) {
    pureCheck(proof, value, refusal(site.head, `The option's component ignores "${name}", whose value has an effect`));
  }
};

// Every read of a rest binding must be a spread onto an option component still to be filled.
const spreadOnlyCheck = (
  checker: ts.TypeChecker,
  sources: Sources,
  { read, element }: Rest,
): readonly ts.Identifier[] => {
  const reads = referencesTo(checker, element, read.getSourceFile());
  const other = reads
    .find((candidate) => {
      const head = ts.isJsxSpreadAttribute(candidate.parent) ? candidate.parent.parent.parent : undefined;
      const tag = head === undefined || !ts.isIdentifier(head.tagName) ? undefined : head.tagName;

      return tag === undefined || !sources.bindings.has(tag.text) || declarationOf(checker, tag) !== undefined;
    });

  if (other !== undefined) {
    const name = textOf(read);

    throw refusal(other, `"${name}" is still read after composing; a rest binding is only for option components`);
  }

  return reads
    .filter((candidate) => {
      return candidate !== read;
    });
};

// A need read from the rest becomes a binding of the rest's pattern, which nothing else may bind or lose to it.
const needCheck = (checker: ts.TypeChecker, rest: Rest, need: ts.Identifier, landing: ts.Node): void => {
  const { pattern, owner } = rest;
  const found = resolvedAt(checker, need, landing);
  const isPattern = found?.parent === pattern && found !== rest.element;
  const reason = `The option's component reads "${need.text}" from "${textOf(rest.read)}"`;

  if (isPattern) {
    return;
  }

  if (found !== undefined && isWithin(found, owner)) {
    throw refusal(landing, `${reason}, and the base binds that name too`);
  }

  const taken = collect(owner, ts.isIdentifier)
    .find((identifier) => {
      if (identifier.text !== need.text || !isReference(identifier)) {
        return false;
      }

      const declaration = declarationOf(checker, identifier);

      return declaration === undefined || !isWithin(declaration, owner);
    });

  if (taken !== undefined) {
    throw refusal(taken, `${reason}, which would capture this read`);
  }
};

// The rest's pattern names what the component reads from it, and loses the rest once no spread reads it.
const restEdit = (
  text: string,
  rest: Rest,
  needs: readonly ts.Identifier[],
  others: readonly ts.Identifier[],
): Edit => {
  const { pattern, element } = rest;
  const own = pattern.elements
    .filter((candidate) => {
      return candidate !== element;
    });
  const owned = own.map(textOf);
  const added = needs
    .map((need) => {
      return need.text;
    })
    .filter((name) => {
      return !owned.includes(name);
    });
  const fresh = [...new Set(added)];

  if (others.length === 0) {
    const indent = indentOf(text, pattern);
    const names = [...own.map(copyOf), ...fresh.map(plain)];

    const span = spanOf(pattern);
    const written = patternOf(names, indent);

    return editOf(span, written);
  }

  const at = element.getStart();
  const isOwnLine = ownsLines(text, spanOf(element));
  const gap = isOwnLine ? `\n${indentOf(text, element)}` : ' ';
  const inserted = fresh
    .map((name) => {
      return `${name},${gap}`;
    });
  const before: Span = {
    start: at,
    end: at,
  };

  const written = plain(inserted.join(''));

  return editOf(before, written);
};

// What the component receives from the attributes, in the order the base writes them.
const passedOf = (proof: Proof, wanted: readonly ts.BindingElement[], site: Site): Passed[] => {
  const names = [...site.given.keys()];

  const placeOf = (each: Passed): number => {
    const name = textOf(each.declaration.name);

    return names.indexOf(name);
  };

  return wanted
    .flatMap((element): Passed[] => {
      const argument = site.given.get(textOf(element.name));

      if (argument === undefined) {
        return [];
      }

      const each: Passed[] = [
        {
          declaration: element,
          kind: kindOf(proof, argument),
          shown: argument,
        },
      ];

      return each;
    })
    .toSorted((left, right) => {
      const before = placeOf(left);
      const after = placeOf(right);

      return before - after;
    });
};

// The children run where the base renders the element, after its attributes: with an effect, they are one more
// argument, read at the {children} slot.
const childrenPassed = (proof: Proof, wanted: readonly ts.BindingElement[], site: Site): Passed[] => {
  const nodes = ts.isJsxElement(site.element) ? site.element.children : [];
  const acting = nodes
    .flatMap((child) => {
      return actsIn(proof, child);
    })
    .slice(0, 1);

  return childrenOf(wanted)
    .flatMap((declaration) => {
      return acting
        .map((shown) => {
          const each: Passed = {
            declaration,
            kind: 'effect',
            shown,
          };

          return each;
        });
    });
};

// `<X ...>children</X>`: the option component's returned element replaces the element that renders it.
export const inlineElement = (
  text: string,
  sources: Sources,
  tag: ts.Identifier,
  head: JsxHead,
  checker: ts.TypeChecker,
): Edit[] => {
  const arrow = arrowOf(sources, tag);
  const root = rootOf(arrow);
  const wanted = wantedOf(arrow);
  const site = siteOf(checker, text, head);
  const pairs = wanted
    .flatMap((element) => {
      const argument = site.given.get(textOf(element.name));
      const pair: [ts.Declaration, ts.Expression][] = argument === undefined ? [] : [[element, argument]];

      return pair;
    });
  const given = new Map(pairs);
  const proof: Proof = {
    checker,
    sources,
    given,
  };

  ignoredCheck(proof, wanted, site);
  landedCheck(checker, sources, arrow, root, site.element);
  captureCheck(checker, root, given);
  const passed = passedOf(proof, wanted, site);
  const children = childrenPassed(proof, wanted, site);

  effectCheck(proof, root, [...passed, ...children]);

  const placement = new Placement(root);
  const needs = placeProps(checker, placement, root, wanted, site);

  placeChildren(checker, placement, root, wanted, site);
  placeKey(placement, root, site);

  const from = indentOf(root.getSourceFile().text, root);
  const to = indentOf(text, site.element);
  const edited = applied(textOf(root), placement.edits);
  const moved = reindent(edited, from, to);
  const body = withPlaced(moved, to, placement.placed);
  const inlined = editOf(spanOf(site.element), body);
  const { rest } = site;

  if (rest === undefined) {
    const alone = [inlined];

    return alone;
  }

  const others = spreadOnlyCheck(checker, sources, rest);

  for (const need of needs) {
    needCheck(checker, rest, need, site.element);
  }

  const named = restEdit(text, rest, needs, others);
  const edits = [inlined, named];

  return edits;
};
