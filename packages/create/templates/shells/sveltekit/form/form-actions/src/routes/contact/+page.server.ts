import { type Actions, fail } from '@sveltejs/kit';

import { type ContactValues, validateContact } from '@services/contact-form/contactFormService';
import { submitContact } from '@apis/contact/contactEndpoints';

import type { ContactAnswer } from '@views/contact/use-contact-form/useContactForm.svelte';

const UNPROCESSABLE = 422;
const BAD_GATEWAY = 502;

// What the action reads of SvelteKit's event, so a suite can hand it a plain request.
interface ContactEvent {
  request: Request;
}

// A field that is missing or sent as a file reads as empty, which the rules refuse.
const textOf = (formData: FormData, name: keyof ContactValues): string => {
  const entry = formData.get(name);

  return typeof entry === 'string' ? entry : '';
};

export const actions = {
  // Validated here whatever the client did: anyone can post to an action.
  default: async ({ request }: ContactEvent) => {
    const formData = await request.formData();
    const values: ContactValues = {
      email: textOf(formData, 'email'),
      message: textOf(formData, 'message'),
    };
    const errors = validateContact(values);

    if (Object.keys(errors).length > 0) {
      const refused: ContactAnswer = {
        stage: 'refused',
        values,
      };

      return fail(UNPROCESSABLE, refused);
    }

    try {
      await submitContact(values);
    }
    catch {
      const failed: ContactAnswer = {
        stage: 'failed',
        values,
      };

      return fail(BAD_GATEWAY, failed);
    }

    const sent: ContactAnswer = {
      stage: 'sent',
      values,
    };

    return sent;
  },
} satisfies Actions;
