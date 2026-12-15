import {
  type ContactKey,
  type ContactValues,
  errorText,
  type Translate,
  validateContact,
} from '@services/contact-form/contactFormService';

import type { SubmitFunction } from '$app/forms';

import type { TextInputProps } from '@ui/text-input/types';

// What the action answers a post with.
export interface ContactAnswer {
  readonly stage: 'refused' | 'failed' | 'sent';
  readonly values: ContactValues;
}

export interface ContactFields {
  email: TextInputProps;
  message: TextInputProps;
}

export interface ContactForm {
  fields: ContactFields;
  readonly sent: boolean;
  readonly failed: boolean;
  readonly submitting: boolean;
  onSend: SubmitFunction;
}

const EMPTY: ContactValues = {
  email: '',
  message: '',
};

// `answer` is a getter, since the page's `form` changes with every post. `translate` names the labels and rules: the
// page's own `m`, or the English beside the rules.
export const useContactForm = (answer: () => ContactAnswer | null, translate: Translate): ContactForm => {
  const first = answer();
  // From the answer: a refusal rendered before JavaScript loads keeps what was typed.
  const typed = first === null ? EMPTY : first.values;
  const values = $state<ContactValues>({ ...typed });
  const left = $state({
    email: false,
    message: false,
  });
  let submitting = $state(false);
  const stage = $derived(answer()?.stage);
  const errors = $derived(validateContact(values));

  const field = (
    name: keyof ContactValues,
    label: ContactKey,
    extra: Partial<TextInputProps>,
  ): TextInputProps => {
    const props: TextInputProps = {
      id: name,
      ...extra,
      get label() {
        return translate(label);
      },
      get value() {
        return values[name];
      },
      get error() {
        const shown = left[name] || stage !== undefined;

        return shown ? errorText(errors[name], translate) : undefined;
      },
      onBlur: () => {
        left[name] = true;
      },
      onChange: (value) => {
        values[name] = value;
      },
    };

    return props;
  };

  const contactForm: ContactForm = {
    fields: {
      email: field('email', 'contactEmail', { type: 'email' }),
      message: field('message', 'contactMessage', { multiline: true }),
    },
    get sent() {
      return stage === 'sent';
    },
    get failed() {
      // The last answer stands until the next one, so a retry under way clears it here.
      return stage === 'failed' && !submitting;
    },
    // The view holds Send on this alone: a button held by a refusal could not resend before JavaScript loads.
    get submitting() {
      return submitting;
    },
    onSend: () => {
      submitting = true;

      return async ({ update }) => {
        // A reset would empty the fields a refusal keeps.
        await update({ reset: false });
        submitting = false;
      };
    },
  };

  return contactForm;
};
