import { isString } from 'es-toolkit';

import { isJsonObject } from '@utils/objectUtils';

const parsedOf = (text: string): object => {
  const parsed: unknown = JSON.parse(text);

  if (!isJsonObject(parsed)) {
    throw new TypeError('.gemini/settings.json must hold an object');
  }

  return parsed;
};

const contextOf = (settings: object): object => {
  const context = 'context' in settings ? settings.context : {};

  if (!isJsonObject(context)) {
    throw new TypeError('context in .gemini/settings.json must hold an object');
  }

  return context;
};

// Gemini CLI takes one name or a list.
const namesOf = (context: object): string[] => {
  const named = 'fileName' in context ? context.fileName : [];
  const listed = [named].flat();

  return listed
    .filter(isString);
};

// Adds the context files the project does not name yet; a file that names them all keeps its bytes.
export const geminiSettingsMerge = (world: string, tree: string): string => {
  const settings = parsedOf(world);
  const context = contextOf(settings);
  const names = namesOf(context);
  const treeSettings = parsedOf(tree);
  const treeContext = contextOf(treeSettings);
  const missing = namesOf(treeContext)
    .filter((name) => {
      return !names.includes(name);
    });

  if (missing.length === 0) {
    return world;
  }

  const merged = {
    ...settings,
    context: {
      ...context,
      fileName: [...names, ...missing],
    },
  };

  return `${JSON.stringify(merged, null, 2)}\n`;
};
