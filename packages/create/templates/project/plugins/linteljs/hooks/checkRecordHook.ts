import { finishCheck } from './utils/checkGateUtils.ts';
import { nodeSystem, readPayload } from './utils/nodeSystemUtils.ts';

const payload = readPayload();

if (payload !== undefined) {
  await finishCheck(nodeSystem, payload);
}
