import { useState } from 'react';
import {
  type Control,
  type FieldError,
  useController,
  useForm,
} from 'react-hook-form';

import {
  type ContactValues,
  errorText,
  type Translate,
  validateContact,
} from '@services/contact-form/contactFormService';
import { useSubmitContact } from '@apis/contact';

import type { TextInputProps } from '@ui';

// A web form's submit and a native press both carry one, so one hook serves `<form>` and `Pressable`.
export interface PreventableEvent {
  preventDefault: () => void;
}

export interface ContactFields {
  email: TextInputProps;
  message: TextInputProps;
}

export interface ContactForm {
  fields: ContactFields;
  sent: boolean;
  failed: boolean;
  submitting: boolean;
  canSubmit: boolean;
  onSubmit: (event: PreventableEvent) => void;
}

type Outcome = 'open' | 'failed' | 'sent';

interface FieldOptions {
  control: Control<ContactValues>;
  name: keyof ContactValues;
  label: string;
  translate: Translate;
  multiline?: boolean;
  type?: 'text' | 'email';
}

// `useController`: the input is controlled, and `register` spreads onto an uncontrolled element.
const useField = ({
  control,
  name,
  label,
  translate,
  multiline = false,
  type = 'text',
}: FieldOptions): TextInputProps => {
  const { field, fieldState } = useController({
    control,
    name,
  });

  const props = {
    id: name,
    label,
    multiline,
    type,
    value: field.value,
    error: errorText(fieldState.error?.message, translate),
    onBlur: field.onBlur,
    onChange: field.onChange,
  };

  return props;
};

// `translate` names the labels and rules: the page's own `t`, or the English beside the rules.
export const useContactForm = (translate: Translate): ContactForm => {
  const [outcome, setOutcome] = useState<Outcome>('open');
  const submit = useSubmitContact();
  const {
    control,
    handleSubmit,
    formState,
  } = useForm<ContactValues>({
    // Checked once a field is left, then on every change, so a fixed value clears its error at once.
    mode: 'onTouched',
    defaultValues: {
      email: '',
      message: '',
    },
    resolver: (values) => {
      const found = validateContact(values);
      const errors = Object.fromEntries(Object.entries(found)
        .map(([name, message]) => {
          const entry: [string, FieldError] = [name, {
            type: 'validate',
            message,
          }];

          return entry;
        }));

      const result = {
        errors,
        values: Object.keys(found).length > 0 ? {} : values,
      };

      return result;
    },
  });

  // Read on every render: the form state is a proxy that tracks only what was read, and `isValid` starts false.
  const {
    isSubmitted,
    isSubmitting,
    isValid,
  } = formState;

  const contactForm: ContactForm = {
    fields: {
      email: useField({
        control,
        name: 'email',
        label: translate('contactEmail'),
        translate,
        type: 'email',
      }),
      message: useField({
        control,
        name: 'message',
        label: translate('contactMessage'),
        translate,
        multiline: true,
      }),
    },
    sent: outcome === 'sent',
    // The last answer stands until the next one, so a retry under way clears it here.
    failed: outcome === 'failed' && !isSubmitting,
    submitting: isSubmitting,
    canSubmit: !isSubmitted || isValid,
    // Wrapped: `handleSubmit` answers a promise-returning handler, which `no-misused-promises` refuses.
    onSubmit: (event) => {
      event.preventDefault();

      void handleSubmit(async (values) => {
        try {
          await submit(values);
          setOutcome('sent');
        }
        catch {
          setOutcome('failed');
        }
      })();
    },
  };

  return contactForm;
};
