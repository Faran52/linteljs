export const CODE_FILE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/u;

// What `from`, a bare or dynamic `import` and `require` name, type-only imports included.
export const SPECIFIER = /(?<=(?:\bfrom|\bimport|\brequire)\s*(?:\(\s*)?["'])[^"'\n]+(?=["'])/gu;

export const DEPENDENCY_KEYS = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
];

// Modules the host that loads a file provides at run time, with no package to install.
export const HOST_MODULES = ['claude-code'];
