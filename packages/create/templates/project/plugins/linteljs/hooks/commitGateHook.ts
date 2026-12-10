import { commitGateReason, startCheck } from './utils/checkGateUtils.ts';
import {
  nodeSystem,
  readPayload,
  writeDecision,
} from './utils/nodeSystemUtils.ts';

const payload = readPayload();

if (payload !== undefined) {
  await startCheck(nodeSystem, payload);
  const reason = await commitGateReason(nodeSystem, payload);
  writeDecision('claude', 'ask', reason);
}
