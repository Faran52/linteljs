import { gitSafetyReason } from './utils/gitSafetyUtils.ts';
import { readCommand } from './utils/hostUtils.ts';
import { readPayload, writeDecision } from './utils/nodeSystemUtils.ts';

const payload = readPayload();
const input = payload === undefined ? undefined : readCommand(payload, 'beforeShellExecution', process.platform);

if (input !== undefined) {
  writeDecision(input.host, 'deny', gitSafetyReason(input.command, input.dialect));
}
