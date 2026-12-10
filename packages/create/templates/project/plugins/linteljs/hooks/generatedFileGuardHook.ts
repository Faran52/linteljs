import { generatedFileReason } from './utils/generatedFileUtils.ts';
import { readEdit } from './utils/hostUtils.ts';
import {
  nodeSystem,
  readPayload,
  writeDecision,
} from './utils/nodeSystemUtils.ts';

const payload = readPayload();
const input = payload === undefined ? undefined : readEdit(payload);

if (input !== undefined) {
  const reason = await generatedFileReason(nodeSystem, input);
  writeDecision(input.host, 'deny', reason);
}
