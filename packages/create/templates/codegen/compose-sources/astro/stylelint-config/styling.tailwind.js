export const extended = () => {
  return [
    'stylelint-config-standard',
    'stylelint-config-recess-order',
    'stylelint-config-tailwindcss',
  ];
};

export const rules = () => {
  return {
    'import-notation': 'string',
    'nesting-selector-no-missing-scoping-root': null,
  };
};
