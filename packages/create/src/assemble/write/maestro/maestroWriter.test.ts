import {
  describe,
  expect,
  it,
} from 'vitest';

import { maestroWriter } from './maestroWriter';

const FLOW = 'appId: com.anonymous.linteljs-project-name\n---\n- launchApp\n';

describe('maestroWriter', () => {
  it('gives a flow the identifier of the app', () => {
    const text = maestroWriter('e2e/home.yaml', FLOW, 'demo-app');

    expect(text).toBe('appId: com.anonymous.demoapp\n---\n- launchApp\n');
  });

  it.each(['src/home.yaml', 'e2e/README.md'])('leaves %s alone', (path) => {
    const text = maestroWriter(path, FLOW, 'demo-app');

    expect(text).toBe(FLOW);
  });

  it('throws when a flow has lost its identifier', () => {
    const write = (): string => {
      return maestroWriter('e2e/home.yaml', '', 'demo-app');
    };

    expect(write).toThrow('e2e/home.yaml no longer contains the anchor: com.anonymous.linteljs-project-name');
  });
});
