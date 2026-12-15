import { stderr, stdout } from 'node:process';

import { Cancelled } from '@prompt/errors/cancelled/cancelledError';

const EXIT_CANCELLED = 130;

const EXIT_FAILED = 1;

// Returns the exit code rather than exiting, so piped stderr is not cut short.
export const boundary = async (run: () => Promise<void>): Promise<number> => {
  try {
    await run();

    return 0;
  }
  catch (error) {
    // Leaving is not a failure: stdout, no "Error:" prefix.
    if (error instanceof Cancelled) {
      stdout.write(`${error.message}\n`);

      return EXIT_CANCELLED;
    }

    stderr.write(`${String(error)}\n`);

    return EXIT_FAILED;
  }
};
