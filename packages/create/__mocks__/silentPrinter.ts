import { vi } from 'vitest';

import { type Printer } from '@terminal/printer/printer';

export const silentPrinter = (): Printer => {
  const sink: Printer = {
    output: 'capture',
    stage: vi.fn(),
    stageDone: vi.fn(),
    notice: vi.fn(),
  };

  return sink;
};
