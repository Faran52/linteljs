'use server';

import { type ContactValues, validateContact } from '@services/contact-form/contactFormService';
import { submitContact } from '@apis/contact/contactEndpoints';

export interface ContactState {
  readonly stage: 'open' | 'refused' | 'sent';
  readonly values: ContactValues;
}

// A field that is missing or sent as a file reads as empty, which the rules refuse.
const textOf = (formData: FormData, name: keyof ContactValues): string => {
  const entry = formData.get(name);

  return typeof entry === 'string' ? entry : '';
};

// Validated here whatever the client did: anyone can post to an action.
export const sendContact = async (previous: ContactState, formData: FormData): Promise<ContactState> => {
  const values: ContactValues = {
    email: textOf(formData, 'email'),
    message: textOf(formData, 'message'),
  };
  const errors = validateContact(values);

  if (Object.keys(errors).length > 0) {
    const refused: ContactState = {
      stage: 'refused',
      values,
    };

    return refused;
  }

  await submitContact(values);

  const sent: ContactState = {
    stage: 'sent',
    values,
  };

  return sent;
};
