import type { Form } from '@config/types';
import type { OptionalChoiceRecord } from '../../types';

export const formAnswer = {
  key: 'form',
  flag: 'form',
  prompt: 'Form library',
  // @tanstack/solid-form has no Solid 2 release, which leaves Solid no form library.
  kind: 'optionalChoice',
  none: {
    label: 'None',
    hint: 'Plain controlled inputs',
  },
  values: {
    'tanstack-form': {
      label: 'TanStack Form',
      hint: 'Typed forms with Zod-ready validation',
    },
    'react-hook-form': {
      label: 'React Hook Form',
      hint: 'Uncontrolled React forms, React targets only',
    },
  },
} as const satisfies OptionalChoiceRecord<Form>;
