import react from '@astrojs/react';

export const integrations = () => {
  return {
    // The guard keeps its memo cache out of coverage.
    integrations: [react({ compiler: process.env.VITEST === undefined })],
  };
};
