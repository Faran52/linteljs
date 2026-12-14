import { gitSpawn } from '@spawns';

import {
  type StepContext,
  type StepOutcome,
  type StepRunner,
} from '../../types';

// Not `existsSync('.git')`: a subdirectory of an existing repo must not get a nested one.
const repositoryEnsured = ({ cwd, onNotice }: StepContext): StepOutcome => {
  const inside = gitSpawn(['rev-parse', '--is-inside-work-tree'], { cwd });

  if (inside.error !== undefined) {
    onNotice(`git unavailable, skipping repository setup: ${inside.error.message}`);

    return 'skipped';
  }

  if (inside.status === 0) {
    return 'ran';
  }

  const created = gitSpawn(['init', '--quiet'], { cwd });

  onNotice(created.status === 0
    ? 'git init: the husky hooks install on the next install'
    : 'no git repository here, so the husky hooks will not install until there is one');

  return 'ran';
};

// git is spawned synchronously; the runner shape is shared with the async steps.
export const gitInitStep: StepRunner = async (context) => {
  return await Promise.resolve(repositoryEnsured(context));
};
