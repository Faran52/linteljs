// By target: the component files its own ESLint config and typecheck read, past those in the shipped glob.
export const COMPONENT_EXTENSIONS: Partial<Record<string, string>> = {
  'astro': 'astro',
  'angular-cli': 'html',
};
