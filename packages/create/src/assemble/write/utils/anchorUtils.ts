// Throws: a silent miss on a drifted anchor would ship the template's value for the project's.
export const anchoredReplace = (text: string, path: string, anchor: string, replacement: string): string => {
  if (!text.includes(anchor)) {
    throw new Error(`${path} no longer contains the anchor: ${anchor.trim()}`);
  }

  return text.replace(anchor, replacement);
};
