import {
  computed,
  ref,
  shallowRef,
} from 'vue';

import {
  type ContactKey,
  type ContactValues,
  errorText,
  type Translate,
  validateContact,
} from '@services/contact-form/contactFormService';
import { useSubmitContact } from '@apis/contact';

import type { TextInputProps } from '@ui/text-input/types';
import type { ContactForm, Outcome } from './types';

type LeftFields = Record<keyof ContactValues, boolean>;

// `translate` names the labels and rules: the page's own `t`, or the English beside the rules.
export const useContactForm = (translate: Translate): ContactForm => {
  const submit = useSubmitContact();
  const values = shallowRef<ContactValues>({
    email: '',
    message: '',
  });
  const left = ref<LeftFields>({
    email: false,
    message: false,
  });
  const attempted = ref(false);
  const sending = ref(false);
  const outcome = ref<Outcome>('open');

  const errors = computed(() => {
    return validateContact(values.value);
  });
  const isReady = computed(() => {
    return !sending.value && Object.keys(errors.value).length === 0;
  });

  const field = (
    name: keyof ContactValues,
    label: ContactKey,
    extra: Partial<TextInputProps> = {},
  ): TextInputProps => {
    const props: TextInputProps = {
      id: name,
      ...extra,
      get label() {
        return translate(label);
      },
      get value() {
        return values.value[name];
      },
      get error() {
        const isShown = left.value[name] || attempted.value;

        return isShown ? errorText(errors.value[name], translate) : undefined;
      },
    };

    return props;
  };

  const send = async (): Promise<void> => {
    attempted.value = true;

    if (!isReady.value) {
      return;
    }

    sending.value = true;

    try {
      await submit(values.value);
      outcome.value = 'sent';
    }
    catch {
      outcome.value = 'failed';
    }

    sending.value = false;
  };

  const contactForm: ContactForm = {
    fields: {
      email: field('email', 'contactEmail', { type: 'email' }),
      message: field('message', 'contactMessage', { multiline: true }),
    },
    get sent() {
      return outcome.value === 'sent';
    },
    get failed() {
      // The last answer stands until the next one, so a retry under way clears it here.
      return outcome.value === 'failed' && !sending.value;
    },
    get canSubmit() {
      // Open until a send is tried, which names what is missing; then held until the rules pass.
      return !attempted.value || isReady.value;
    },
    set: (name, value) => {
      values.value = {
        ...values.value,
        [name]: value,
      };
    },
    blur: (name) => {
      left.value[name] = true;
    },
    onSubmit: (event) => {
      event.preventDefault();
      void send();
    },
  };

  return contactForm;
};
