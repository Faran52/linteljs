import {
  applied,
  type Copy,
  type Edit,
  editOf,
  plain,
} from './editUtils';
import { type Span, spanOf } from './sourceUtils';

import type ts from 'typescript';

// An edit and where what it writes starts in the text it makes.
interface Placed {
  edit: Edit;
  at: number;
}

const WRITTEN = /\S/u;

const WRITTEN_CHARACTERS = /\S/gu;

// What stands for a character an edit wrote: no source holds it.
const MARK = '\u0000';

// A token as a map holds it: its length, once for each of its characters, so no part of it and nothing grown from it
// reads as a token.
const shapeOf = (length: number): string => {
  return String
    .fromCodePoint(length)
    .repeat(length);
};

// What an edit writes, as a map of it: each character but whitespace marked.
const markedOf = (insert: string): string => {
  return insert
    .replaceAll(WRITTEN_CHARACTERS, (character) => {
      return MARK.repeat(character.length);
    });
};

// A map of a text, one character for each of its own, as an edit leaves it: `written` stands for what the edit wrote,
// but the runs the edit copies keep what the map has for them.
const mappedBy = (map: string, edit: Edit, written: string): Edit => {
  const kept = edit.copies
    .map(({
      from,
      to,
      length,
    }) => {
      const span: Span = {
        start: to,
        end: to + length,
      };
      const held = plain(map.slice(from, from + length));

      return editOf(span, held);
    });
  const mapped = plain(applied(written, kept));

  return editOf(edit, mapped);
};

// Where an edit took out more than whitespace: right after the copy before what it took, else where it starts.
const removedOf = (text: string, edit: Edit, at: number): number[] => {
  const ordered = edit.copies
    .toSorted((left, right) => {
      return left.from - right.from;
    });
  const end: Copy = {
    from: edit.end,
    to: 0,
    length: 0,
  };
  let from = edit.start;
  let point = at;

  const stops = [...ordered, end];

  return stops
    .map((copy) => {
      const gap = {
        taken: text.slice(from, copy.from),
        point,
      };

      from = Math.max(from, copy.from + copy.length);
      point = at + copy.to + copy.length;

      return gap;
    })
    .filter(({ taken }) => {
      return WRITTEN.test(taken);
    })
    .map((gap) => {
      return gap.point;
    });
};

// Where a position lands: past every edit before it, and inside one, where a copy carries it or where the edit starts.
const pointIn = (placed: readonly Placed[], position: number): number => {
  let landed = position;

  for (const { edit, at } of placed) {
    const copy = edit.copies
      .find(({ from, length }) => {
        return from <= position && position <= from + length;
      });

    if (edit.end <= position) {
      landed = position - edit.end + at + edit.insert.length;
    }
    else if (edit.start < position) {
      landed = copy === undefined ? at : at + copy.to + position - copy.from;
    }
  }

  return landed;
};

/**
 * Tokens and what filling wrote, carried through every edit of a text exactly: a token keeps its identity while no
 * edit covers it or an edit carries it whole, and a span is touched when an edit wrote into it or took something out
 * of it. Whitespace alone, as a reindent writes, is not written.
 */
export class Follower {
  // The text with each tracked token in its shape.
  private tracked: string;

  // The text with each character an edit wrote marked.
  private written: string;

  // Where edits took something out.
  private removed = new Set<number>();

  public constructor(text: string) {
    this.tracked = text;
    this.written = text;
  }

  // A token of the text as it now stands.
  public track(node: ts.Node): void {
    const { start, end } = spanOf(node);

    this.tracked = this.tracked.slice(0, start) + shapeOf(end - start) + this.tracked.slice(end);
  }

  // Whether a node is, whole, a token that was tracked.
  public has(node: ts.Node): boolean {
    const { start, end } = spanOf(node);

    return this.tracked.slice(start, end) === shapeOf(end - start);
  }

  // Whether edits wrote into a node, or took something out from inside it.
  public isTouched(node: ts.Node): boolean {
    const { start, end } = spanOf(node);
    const isCut = this.removed
      .values()
      .some((point) => {
        return point > start && point < end;
      });

    return isCut || this.written
      .slice(start, end)
      .includes(MARK);
  }

  public readonly follow = (text: string, edits: readonly Edit[]): void => {
    const placed: Placed[] = [];
    let shift = 0;

    for (const edit of edits
      .toSorted((left, right) => {
        return left.start - right.start || left.end - right.end;
      })) {
      placed.push({
        edit,
        at: edit.start + shift,
      });

      shift += edit.insert.length - edit.end + edit.start;
    }

    const moved = [...this.removed]
      .map((point) => {
        return pointIn(placed, point);
      });
    const added = placed
      .flatMap(({ edit, at }) => {
        return removedOf(text, edit, at);
      });
    const tracked = edits
      .map((edit) => {
        return mappedBy(this.tracked, edit, edit.insert);
      });
    const written = edits
      .map((edit) => {
        const marked = markedOf(edit.insert);

        return mappedBy(this.written, edit, marked);
      });

    this.removed = new Set([...moved, ...added]);
    this.tracked = applied(this.tracked, tracked);
    this.written = applied(this.written, written);
  };
}
