import { type ContactValues, validateContact } from '@services/contact-form/contactFormService';

export interface ContactResult {
  status: number;
}

export type SubmitContact = (values: ContactValues) => Promise<ContactResult>;

// Local: with no mock server, a starter that posted somewhere would fail offline and in CI.
export const createSubmitContact = (): SubmitContact => {
  return async (values) => {
    const errors = validateContact(values);

    if (Object.keys(errors).length > 0) {
      throw new Error('Contact details are not valid');
    }

    return await Promise.resolve({ status: 200 });
  };
};
