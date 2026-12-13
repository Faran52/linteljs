import { getViteConfig } from 'astro/config';

import {
  conditions,
  exported,
  include,
  inline,
} from './hostedFramework';
import { teardown } from './styling';

const factoryConfig = getViteConfig({
  ...conditions(),
  test: {
    globals: true,
    environment: 'happy-dom',
    ...inline(),
    ...teardown,
    setupFiles: ['./__mocks__/setupTests.ts'],
    execArgv: ['--no-experimental-webstorage'],
    coverage: {
      provider: 'v8',
      include: [include],
      exclude: [
        '**/*.test.*',
        '**/*.d.ts',
        'src/typings/**',
        'src/{main,index}.{ts,tsx}',
        '**/*.stylex.{ts,tsx}',
      ],
      thresholds: {
        lines: 100,
        branches: 100,
        functions: 100,
        statements: 100,
      },
    },
  },
});

// @lintel:comment ./hostedFramework#exportedComment
export default exported(factoryConfig);
