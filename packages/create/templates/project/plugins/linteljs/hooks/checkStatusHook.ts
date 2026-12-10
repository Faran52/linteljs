// What the check band reads: one word, or nothing outside a git project with a `check` script.
import { checkState } from './utils/checkGateUtils.ts';
import { nodeSystem } from './utils/nodeSystemUtils.ts';

const state = await checkState(nodeSystem, process.cwd());

process.stdout.write(state ?? '');
