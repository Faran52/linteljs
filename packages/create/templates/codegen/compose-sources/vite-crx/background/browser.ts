export type InstalledDetails = chrome.runtime.InstalledDetails;

export const installed: Record<'first' | 'update', InstalledDetails> = {
  first: { reason: 'install' },
  update: { reason: 'update' },
};

export const browserCases = (): void => {};
