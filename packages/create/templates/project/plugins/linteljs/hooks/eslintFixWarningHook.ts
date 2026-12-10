import { eslintFixReason } from './utils/eslintFixUtils.ts';
import { readCommand } from './utils/hostUtils.ts';
import { readPayload, writeDecision } from './utils/nodeSystemUtils.ts';

const payload = readPayload();
const input = payload === undefined ? undefined : readCommand(payload, 'postToolUse', process.platform);

if (input !== undefined) {
  writeDecision(input.host, 'warn', eslintFixReason(input.command, input.dialect));
}
