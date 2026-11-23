import { reactRouter } from '@react-router/dev/vite';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';

import { notFoundPlugin } from './notFound';

import type { PluginOption } from 'vite';

export const routerPlugins = (): PluginOption[] => {
  return [
    notFoundPlugin,
    ...(process.env.VITEST === undefined ? [reactRouter()] : [react()]),
  ];
};

export const tailwindPlugins = (): PluginOption[] => {
  return [
    notFoundPlugin,
    ...(process.env.VITEST === undefined ? [reactRouter()] : [react()]),
    tailwindcss(),
  ];
};

export const pluginsAfter = (first: PluginOption): PluginOption[] => {
  return [
    first,
    notFoundPlugin,
    ...(process.env.VITEST === undefined ? [reactRouter()] : [react()]),
  ];
};
