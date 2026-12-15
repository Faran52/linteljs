#!/usr/bin/env node
import process, { argv } from 'node:process';

import { boundary, main } from '../src/terminal';

process.exitCode = await boundary(async () => {
  await main(argv.slice(2));
});
