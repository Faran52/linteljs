import {
  describe,
  expect,
  it,
} from 'vitest';

import { serializedPackageJson } from './packageJsonUtils';

describe('serializedPackageJson', () => {
  it('writes two-space JSON with a final newline', () => {
    const text = serializedPackageJson({ name: 'demo' });

    expect(text).toBe('{\n  "name": "demo"\n}\n');
  });
});
