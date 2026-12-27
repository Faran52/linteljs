// SessionStart (clear): hands the fresh session the ledger status, where this machine has one.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const statusFile = path.join(homedir(), 'Desktop/Self/LintelJS/STATUS.md');

if (existsSync(statusFile)) {
  const status = readFileSync(statusFile, 'utf8');
  const commits = execFileSync('/usr/bin/git', [
    'log',
    '--oneline',
    '-8',
  ], { encoding: 'utf8' });

  const context = [
    'Fresh session after /clear: this is the pickup. Do not read STATUS.md again, it is below.',
    'Check live agents (ListAgents) and the commits against it, and correct rows with `led -p linteljs`.',
    'Start the top queued item unless it waits on the user, then reply in two lines: what runs now, what is next.',
    '',
    commits,
    status,
  ].join('\n');

  process.stdout.write(context);
}
