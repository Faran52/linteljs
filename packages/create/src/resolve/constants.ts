import { type Step } from './types';

export const STEPS: readonly Step[] = [
  {
    id: 'git-init',
    needs: [],
  },
  {
    id: 'install',
    needs: [],
  },
  {
    id: 'fix',
    needs: ['install'],
  },
];
