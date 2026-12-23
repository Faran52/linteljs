import { API_URL } from '$app/env/private';

import { request } from '@utils/fetchExtendedUtils';

import type { ContactValues } from '@services/contact-form/contactFormService';

export interface ContactResult {
  status: number;
}

// A real request, which MSW answers from `__mocks__/msw/handlers.ts` in development and in the suites.
export const submitContact = async (values: ContactValues): Promise<ContactResult> => {
  return await request<ContactResult>('/contact', {
    method: 'POST',
    body: values,
    baseUrl: API_URL,
  });
};
