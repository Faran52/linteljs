import { APP_ID_PREFIX, JAVA_RESERVED } from '../constants';

// Expo's own default, in the characters both stores take: letters and digits, a letter first.
export const appIdOf = (name: string): string => {
  const segment = name.replaceAll(/[^a-z0-9]/giu, '');
  const isValid = /^[a-z]/iu.test(segment) && !JAVA_RESERVED.includes(segment);

  const prefix = isValid ? APP_ID_PREFIX : `${APP_ID_PREFIX}x`;

  return `${prefix}${segment}`;
};
