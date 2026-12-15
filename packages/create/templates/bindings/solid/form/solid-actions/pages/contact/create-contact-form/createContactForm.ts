import {
  type Accessor,
  action,
  createOptimistic,
  createSignal,
  flush,
} from 'solid-js';

import {
  type ContactErrors,
  type ContactKey,
  type ContactValues,
  errorText,
  type Translate,
  validateContact,
} from '@services/contact-form/contactFormService';
import { createSubmitContact } from '@apis/contact';

import type { TextInputProps } from '@ui';

export interface ContactFields {
  email: TextInputProps;
  message: TextInputProps;
}

export interface ContactForm {
  fields: ContactFields;
  sent: Accessor<boolean>;
  failed: Accessor<boolean>;
  canSubmit: Accessor<boolean>;
  onSubmit: (event: SubmitEvent) => void;
}

type Stage = 'open' | 'refused' | 'failed' | 'sent';

// `translate` names the labels and rules: the page's own `t`, or the English beside the rules.
export const createContactForm = (translate: Translate): ContactForm => {
  const [values, setValues] = createSignal<ContactValues>({
    email: '',
    message: '',
  });
  const [left, setLeft] = createSignal({
    email: false,
    message: false,
  });
  const [stage, setStage] = createSignal<Stage>('open');
  const [sending, setSending] = createOptimistic(false);
  const submit = createSubmitContact();

  const errors = (): ContactErrors => {
    const current = values();

    return validateContact(current);
  };

  const valid = (): boolean => {
    const found = errors();

    return Object.keys(found).length === 0;
  };

  const send = action(async function* (details: ContactValues) {
    setSending(true);

    let answer: Stage = 'sent';

    try {
      await submit(details);
    }
    catch {
      answer = 'failed';
    }

    // Back into the action before the write: after an `await` it would land outside.
    yield;
    setStage(answer);
  });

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
        return values()[name];
      },
      get error() {
        const shown = left()[name] || stage() !== 'open';

        return shown ? errorText(errors()[name], translate) : undefined;
      },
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
    };

    return props;
  };

  const contactForm: ContactForm = {
    fields: {
      email: field('email', 'contactEmail', { type: 'email' }),
      message: field('message', 'contactMessage', { multiline: true }),
    },
    sent: () => {
      return stage() === 'sent';
    },
    failed: () => {
      // The last answer stands until the next one, so a retry under way clears it here.
      return stage() === 'failed' && !sending();
    },
    canSubmit: () => {
      // Open until a send is tried, which names what is missing; then held until the rules pass.
      return !sending() && (stage() === 'open' || valid());
    },
    onSubmit: (event) => {
      event.preventDefault();
      // A value typed in this same task is still batched, and the rules would read the one before it.
      flush();

      if (!valid()) {
        setStage('refused');

        return;
      }

      const details = values();

      void send(details);
    },
  };

  return contactForm;
};
