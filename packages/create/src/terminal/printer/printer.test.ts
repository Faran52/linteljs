import { stdout } from 'node:process';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';

import { SPINNER_INTERVAL } from './constants';
import { printer } from './printer';

const wasTTY = stdout.isTTY;

const silenced = (): MockInstance<typeof stdout.write> => {
  return vi.spyOn(stdout, 'write').mockReturnValue(true);
};

const textOf = (writes: MockInstance<typeof stdout.write>): string[] => {
  return writes.mock.calls
    .map(([text]) => {
      return String(text);
    });
};

afterEach(() => {
  stdout.isTTY = wasTTY;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('on a terminal', () => {
  beforeEach(() => {
    stdout.isTTY = true;
    vi.useFakeTimers();
  });

  it('captures step output', () => {
    const { output } = printer();

    expect(output).toBe('capture');
  });

  it('turns a spinner on the stage line, then overwrites it with a done line', () => {
    const writes = silenced();
    const live = printer();

    live.stage('install');
    vi.advanceTimersByTime(SPINNER_INTERVAL);
    live.stageDone('install', 1234);
    vi.advanceTimersByTime(SPINNER_INTERVAL);
    const lines = textOf(writes);

    expect(lines).toEqual([
      '\u001B[K  ⠙ install\r',
      '\u001B[K  ⠹ install\r',
      '\u001B[K  install  done in 1.2s\n',
    ]);
  });

  it('writes a notice on a line of its own over the spinner', () => {
    const writes = silenced();

    printer().notice('Kept a.ts as it is');
    const lines = textOf(writes);

    expect(lines).toEqual(['\u001B[K  Kept a.ts as it is\n']);
  });
});

describe('behind a pipe', () => {
  beforeEach(() => {
    stdout.isTTY = false;
  });

  it('lets step output through', () => {
    const { output } = printer();

    expect(output).toBe('inherit');
  });

  it('writes each event as a plain line', () => {
    const writes = silenced();
    const piped = printer();

    piped.stage('install');
    piped.notice('Kept a.ts as it is');
    piped.stageDone('install', 1234);
    const lines = textOf(writes);

    expect(lines).toEqual([
      'install\n',
      '  Kept a.ts as it is\n',
      '      done in 1.2s\n',
    ]);
  });
});
