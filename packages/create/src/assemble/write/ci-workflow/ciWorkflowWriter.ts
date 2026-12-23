import { NODE_MAJOR_TOKEN } from './constants';

// The major alone, so CI takes its newest release and never one below `engines.node`. Throws: a workflow that lost
// its token would run whatever Node it names.
export const ciWorkflowWriter = (text: string, nodeVersion: string): string => {
  if (!text.includes(NODE_MAJOR_TOKEN)) {
    throw new Error(`ci.yml no longer contains the token: ${NODE_MAJOR_TOKEN}`);
  }

  const major = Number.parseInt(nodeVersion, 10);
  const nodeMajor = String(major);

  return text.replace(NODE_MAJOR_TOKEN, nodeMajor);
};
