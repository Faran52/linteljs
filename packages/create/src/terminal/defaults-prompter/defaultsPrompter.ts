import { type Prompter } from '../types';

// A run that asks nothing takes each question's default.
export const defaultsPrompter: Prompter = {
  select: async ({ initialValue }) => {
    return await Promise.resolve(initialValue);
  },
  multiselect: async ({ initialValues }) => {
    return await Promise.resolve(initialValues);
  },
  text: async ({ initialValue }) => {
    return await Promise.resolve(initialValue);
  },
  isCancel: (value): value is symbol => {
    return typeof value === 'symbol';
  },
};
