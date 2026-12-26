// The root's `dev` under npm, which runs one workspace after another and so never reaches a second server.
import process, { cwd, exit } from 'node:process';

import { startProjects } from './utils/startProjectsUtils.ts';

const root = cwd();
const { ended, stop } = startProjects(root);

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
process.on('SIGHUP', stop);

const code = await ended;

exit(code);
