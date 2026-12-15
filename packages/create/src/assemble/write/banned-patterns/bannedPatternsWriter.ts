import { type Answered } from '@choices/read/manifest/manifestReader';

const STRICT_FLOOR = "const TYPE_SAFETY: TypeSafety = 'strict';";
const RELAXED_FLOOR = "const TYPE_SAFETY: TypeSafety = 'relaxed';";

// Throws: a silent miss on a drifted anchor would ship the strict floor to a relaxed project.
export const bannedPatternsWriter = (text: string, typeSafety: Answered['typeSafety']): string => {
  if (typeSafety !== 'relaxed') {
    return text;
  }

  if (!text.includes(STRICT_FLOOR)) {
    throw new Error(`checkBannedPatterns.ts no longer contains the anchor: ${STRICT_FLOOR}`);
  }

  return text.replace(STRICT_FLOOR, RELAXED_FLOOR);
};
