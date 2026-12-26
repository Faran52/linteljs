// This repo's own mod. The shipped check band and context ceiling are carried byte for byte (held equal by the
// shipped `hooks.test.ts`).
import { registerCheckBand } from './checkBand.tsx';
import { registerContextCeiling } from './contextCeiling.tsx';
import { registerGuards } from './repoGuards.ts';

import type { Register } from 'claude-code';

export const register: Register = (on, options) => {
  registerCheckBand(on);
  registerContextCeiling(on, options);
  registerGuards(on);
};
