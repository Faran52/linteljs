import { vi } from 'vitest';

// With `isolate: false`, as Stryker runs the suites, a module an earlier suite loaded would keep its unmocked imports.
vi.resetModules();
