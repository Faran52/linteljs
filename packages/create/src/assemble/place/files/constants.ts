// A layer's folder for what every project holds at its own root, such as a tool's config.
export const PROJECT_ROOT = 'root';

// The aliases every shell declares alike, the only ones a layer file may import through.
export const CORE_ALIASES: readonly string[] = [
  '@apis',
  '@config',
  '@i18n',
  '@lib',
  '@mocks',
  '@services',
  '@styles',
  '@ui',
  '@utils',
];

export const RELATIVE_SPECIFIER = /(["'])(\.\.?\/[^\n"']*)\1/g;

export const ALIAS_SPECIFIER = /(["'])(@[^\n"']*)\1/g;
