import { useActionState, useState } from 'react';

import {
  type ContactValues,
  errorText,
  type Translate,
  validateContact,
} from '@services/contact-form/contactFormService';

import { type ContactState, sendContact } from '../send-contact/sendContact';

import type { TextInputProps } from '@ui';

export interface ContactFields {
  email: TextInputProps;
  message: TextInputProps;
}

export interface ContactForm {
  fields: ContactFields;
  sent: boolean;
  failed: boolean;
  submitting: boolean;
  action: (formData: FormData) => void;
}

const INITIAL: ContactState = {
  stage: 'open',
  values: {
    email: '',
    message: '',
  },
};

// `translate` names the labels and rules: the page's own `t`, or the English beside the rules.
export const useContactForm = (translate: Translate): ContactForm => {
  // The action itself, unwrapped: a wrapper is not a server action, so the form would need JavaScript to send.
  const [
    state,
    action,
    submitting,
  ] = useActionState(sendContact, INITIAL);
  // From the answer: a refusal rendered before JavaScript loads keeps what was typed.
  const [values, setValues] = useState(state.values);
  const [left, setLeft] = useState({
    email: false,
    message: false,
  });
  const errors = validateContact(values);

  const field = (
    name: keyof ContactValues,
    label: string,
    extra: Partial<TextInputProps>,
  ): TextInputProps => {
    const shown = left[name] || state.stage !== 'open';

    const props: TextInputProps = {
      id: name,
      label,
      value: values[name],
      error: shown ? errorText(errors[name], translate) : undefined,
      onBlur: () => {
        setLeft((current) => {
          const next = {
            ...current,
            [name]: true,
          };

          return next;
        });
      },
      onChange: (value) => {
        setValues((current) => {
          const next = {
            ...current,
            [name]: value,
          };

          return next;
        });
      },
      ...extra,
    };

    return props;
  };

  const emailLabel = translate('contactEmail');
  const messageLabel = translate('contactMessage');
  const contactForm: ContactForm = {
    fields: {
      email: field('email', emailLabel, { type: 'email' }),
      message: field('message', messageLabel, { multiline: true }),
    },
    sent: state.stage === 'sent',
    // The last answer stands until the next one, so a retry under way clears it here.
    failed: state.stage === 'failed' && !submitting,
    // The page holds Send on this alone: a button held by a refusal could not resend before JavaScript loads.
    submitting,
    action,
  };

  return contactForm;
};
