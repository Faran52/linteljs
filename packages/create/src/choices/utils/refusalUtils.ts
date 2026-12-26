import { Refused } from '../errors/refused/refusedError';

export const notOffered = (flag: string, value: string, offers: readonly string[]): Refused => {
  return new Refused(`--${flag} ${value} is not offered here; pick from: ${offers.join(', ')}`);
};
