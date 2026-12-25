import { isNil } from 'es-toolkit';
import {
  type Document,
  isAlias,
  isMap,
  isScalar,
  isSeq,
  type Node,
  type Pair,
  parseDocument,
} from 'yaml';

import { type RangeEntry } from '../types';

type Value = Node | null | undefined;

type Field = [string, Value];

const resolvedOf = (node: Value, document: Document): Value => {
  return isAlias(node) ? node.resolve(document) : node;
};

// `<<`, which brings another map's keys in.
const isMerge = ({ key }: Pair<Node, Value>): boolean => {
  return isScalar(key) && typeof key.value === 'symbol';
};

// The last of a key counts: a map's own win over those it brings in, and the first map it names over the next.
const fieldsOf = (node: Value, document: Document): Field[] => {
  const found = resolvedOf(node, document);
  const pairs = isMap<Node, Value>(found) ? found.items : [];
  const named = isSeq<Node>(found) ? found.items : [];
  const own = pairs
    .filter((pair) => {
      return !isMerge(pair);
    })
    .map(({ key, value }) => {
      const field: Field = [String(key), value];

      return field;
    });
  const brought = pairs
    .filter(isMerge)
    .map(({ value }) => {
      return value;
    })
    .concat(named)
    .toReversed()
    .flatMap((source) => {
      return fieldsOf(source, document);
    });

  return brought.concat(own);
};

const entriesUnder = (
  node: Value,
  keys: readonly string[],
  document: Document,
  text: string,
): RangeEntry[] => {
  const last = new Map(fieldsOf(node, document));
  const fields = [...last];

  return fields
    .flatMap(([key, value]) => {
      const path = [...keys, key];
      const scalar = resolvedOf(value, document);
      // An alias is replaced itself: what it names may be another package's version too.
      const place = value?.range;

      if (!isScalar(scalar) || isNil(place)) {
        return entriesUnder(value, path, document, text);
      }

      const [start, end] = place;
      const source = text
        .slice(start, end)
        .trimEnd();
      const inset = /^["']/u.test(source) ? 1 : 0;
      const entry: RangeEntry = {
        keys: path,
        range: String(scalar.value),
        start: start + inset,
        end: start + source.length - inset,
      };

      const entries = source === '' ? [] : [entry];

      return entries;
    });
};

// Each value of the file's maps, with the keys down to it and the place to write another.
export const yamlEntriesOf = (text: string, path: string): RangeEntry[] => {
  const document = parseDocument(text, {
    merge: true,
    // Every value is text, as `5.10` is.
    schema: 'failsafe',
  });
  const [error] = document.errors;

  if (error !== undefined) {
    // The lines of the file it quotes follow.
    const reason = error.message.replace(/:\n[^]*/u, '');

    throw new SyntaxError(`${path} is not valid YAML: ${reason}`, { cause: error });
  }

  return entriesUnder(document.contents, [], document, text);
};
