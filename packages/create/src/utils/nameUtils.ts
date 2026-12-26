import { kebabCase } from 'es-toolkit';

// A scoped name keeps its scope in package.json and in a manager's commands: the directory, title and heading drop it.
export const unscopedName = (name: string): string => {
  return name.replace(/^@[^/]*\//, '');
};

// A project's name, which is also its directory under apps/ or packages/.
export const projectNameOf = (name: string): string => {
  const unscoped = unscopedName(name);

  return kebabCase(unscoped);
};

// The npm name of the project that `name` gives, its scope kept.
export const packageNameOf = (name: string): string => {
  const unscoped = unscopedName(name);
  const scope = name.slice(0, name.length - unscoped.length);

  return `${scope}${projectNameOf(name)}`;
};
