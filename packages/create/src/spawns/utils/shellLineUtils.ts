// What no shell expands, splits or quotes, cmd.exe included.
const PLAIN_WORD = /^[\w.:-]+$/u;

// npm, pnpm and yarn are `.cmd` files on Windows, which Node starts only through a shell. Nothing is quoted here, so a
// word that needs it, as a path or a project's name may, is refused.
export const shellLineOf = (words: readonly string[]): string => {
  const unsafe = words
    .find((word) => {
      return !PLAIN_WORD.test(word);
    });

  if (unsafe !== undefined) {
    throw new TypeError(`${JSON.stringify(unsafe)} cannot go through a shell`);
  }

  return words.join(' ');
};
