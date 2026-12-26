import { COMPONENT_EXTENSIONS } from './constants';

const SCRIPT_GLOB = "'*.{ts,tsx,mts,cts,vue,svelte}'";

// Throws: a silent miss on a drifted anchor would commit the target's components unchecked.
export const lintStagedWriter = (text: string, target: string): string => {
  const extension = COMPONENT_EXTENSIONS[target];

  if (extension === undefined) {
    return text;
  }

  if (!text.includes(SCRIPT_GLOB)) {
    throw new Error(`lint-staged.config.js no longer contains the anchor: ${SCRIPT_GLOB}`);
  }

  return text.replace(SCRIPT_GLOB, `'*.{ts,tsx,mts,cts,vue,svelte,${extension}}'`);
};
