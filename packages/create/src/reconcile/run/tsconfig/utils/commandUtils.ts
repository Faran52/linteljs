import {
  CHANGES_FOLDER,
  COMMAND_SEPARATOR,
  QUOTED_WHOLE,
} from '../constants';

export interface Rewrite {
  readonly text: string;
  // Holds a command that was meant to change and could not be read.
  readonly isLeft: boolean;
}

export const unchangedOf = (text: string): Rewrite => {
  const rewrite: Rewrite = {
    text,
    isLeft: false,
  };

  return rewrite;
};

export const isQuotedWhole = (script: string): boolean => {
  return script
    .split(COMMAND_SEPARATOR)
    .every((part) => {
      return QUOTED_WHOLE.test(part);
    });
};

// The script with each command that is meant rewritten, where it runs at the project root and outside quotes.
export const scriptRewrite = (
  script: string,
  isMeant: (command: string) => boolean,
  rewriteOf: (command: string) => Rewrite,
): Rewrite => {
  const parts = script.split(COMMAND_SEPARATOR);
  const isWhole = isQuotedWhole(script);
  const rewrites = parts
    .map((part, index): Rewrite => {
      if (!isMeant(part)) {
        return unchangedOf(part);
      }

      const isMoved = parts
        .slice(0, index)
        .some((earlier) => {
          return CHANGES_FOLDER.test(earlier);
        });
      const left: Rewrite = {
        text: part,
        isLeft: true,
      };

      return isWhole && !isMoved ? rewriteOf(part) : left;
    });
  const text = rewrites
    .map((rewrite) => {
      return rewrite.text;
    })
    .join('');
  const rewrite: Rewrite = {
    text,
    isLeft: rewrites
      .some(({ isLeft }) => {
        return isLeft;
      }),
  };

  return rewrite;
};
