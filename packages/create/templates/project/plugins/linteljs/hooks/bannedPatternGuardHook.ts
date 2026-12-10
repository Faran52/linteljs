import { bannedPatternReason } from './utils/bannedPatternUtils.ts';
import { readEdit } from './utils/hostUtils.ts';
import {
  nodeSystem,
  readPayload,
  writeDecision,
} from './utils/nodeSystemUtils.ts';

const payload = readPayload();
const input = payload === undefined ? undefined : readEdit(payload);

if (input !== undefined) {
  const reason = await bannedPatternReason(nodeSystem, input, process.env['CLAUDE_PROJECT_DIR']);
  writeDecision(input.host, 'block', reason);
}
