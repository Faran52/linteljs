import type { ContactValues } from '@services/contact-form/contactFormService';

import type { TextInputProps } from '@ui/text-input/types';

export interface ContactFields {
  email: TextInputProps;
  message: TextInputProps;
}

export type Outcome = 'open' | 'failed' | 'sent';

export interface ContactForm {
  fields: ContactFields;
  readonly sent: boolean;
  readonly failed: boolean;
  readonly canSubmit: boolean;
  set: (name: keyof ContactValues, value: string) => void;
  blur: (name: keyof ContactValues) => void;
  onSubmit: (event: Event) => void;
}
