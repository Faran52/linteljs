export const input = () => {
  return {
    // crx reads its inputs from the manifest, which cannot name the devtools panel.
    build: { rolldownOptions: { input: { panel: 'panel.html' } } },
  };
};
