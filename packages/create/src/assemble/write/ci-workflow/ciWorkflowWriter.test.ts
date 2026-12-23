import {
  describe,
  expect,
  it,
} from 'vitest';

import { ciWorkflowWriter } from './ciWorkflowWriter';

describe('ciWorkflowWriter', () => {
  it('names the major alone, and changes nothing else', () => {
    const text = ciWorkflowWriter('  with:\n    node-version: linteljs-node-major\n    cache: npm\n', '24.15.1');

    expect(text).toBe('  with:\n    node-version: 24\n    cache: npm\n');
  });

  it('throws when the workflow has lost its token', () => {
    const write = (): string => {
      return ciWorkflowWriter('    node-version: 24\n', '26.0.0');
    };

    expect(write).toThrow('ci.yml no longer contains the token: linteljs-node-major');
  });
});
