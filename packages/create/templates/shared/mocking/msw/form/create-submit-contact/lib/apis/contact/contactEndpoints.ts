import { apiUrl } from '@config/apiUrl';

import { request } from '@utils/fetchExtendedUtils';

import type { ContactValues } from '@services/contact-form/contactFormService';

export interface ContactResult {
  status: number;
}

export type SubmitContact = (values: ContactValues) => Promise<ContactResult>;

// A real request, which MSW answers from `__mocks__/msw/handlers.ts` in development and in the suites.
// The address is read before the send: a missing one throws here, outside what a caller of the send catches.
export const createSubmitContact = (): SubmitContact => {
  const baseUrl = apiUrl();

  return async (values) => {
    return await request<ContactResult>('/contact', {
      method: 'POST',
      body: values,
      baseUrl,
    });
  };
};
