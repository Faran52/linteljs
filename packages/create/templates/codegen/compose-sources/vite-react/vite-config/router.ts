import type { PluginOption } from 'vite';

export const routerPlugins = (): PluginOption[] => {
  return [];
};

export const tailwindPlugins = (): PluginOption[] => {
  return [];
};

export const pluginsAfter = (first: PluginOption): PluginOption[] => {
  return [first];
};
