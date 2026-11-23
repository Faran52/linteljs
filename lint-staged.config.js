// The glob drops `tsx`, `vue` and `svelte`: here they are only template text for frameworks not installed.
const config = {
  '*.{ts,mts,cts}': (stagedFiles) => {
    const files = stagedFiles.join(' ');

    const commands = [
      `node scripts/checkBannedPatterns.ts ${files}`,
      `eslint ${files} --fix`,
      `node packages/create/templates/project/scripts/typecheckStaged.ts ${files}`,
    ];

    return commands;
  },
  '*.css': ['stylelint --config stylelint.config.js --fix'],
};

export default config;
