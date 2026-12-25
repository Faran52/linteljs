import {
  basename,
  extname,
  join,
} from 'node:path';

import { type FixerSample, parseableSamples } from '../../eslint-plugin/__mocks__/fixerSamples';

import type { Framework } from '../src/types';

interface PluginSample {
  name: string;
  code: string;
  // One directory each, since many samples share a file name.
  file: string;
  framework: Framework | undefined;
}

const SFC_FRAMEWORKS = new Map<string, Framework>([
  ['.astro', 'astro'],
  ['.svelte', 'svelte'],
  ['.vue', 'vue'],
]);

const fileNameOf = ({ filename, typescript }: FixerSample): string => {
  if (filename === undefined) {
    return typescript ? 'sample.ts' : 'sample.js';
  }

  return basename(filename);
};

export const pluginSamples = (): PluginSample[] => {
  return parseableSamples()
    .map((sample, index) => {
      const fileName = fileNameOf(sample);
      const file = join(String(index), fileName);
      const extension = extname(fileName);

      const pluginSample = {
        name: sample.name,
        code: sample.code,
        file,
        framework: SFC_FRAMEWORKS.get(extension),
      };

      return pluginSample;
    });
};
