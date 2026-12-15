<script lang="ts">
  import ContactView from '@views/contact/ContactView.svelte';

  import type { ContactAnswer } from '@views/contact/use-contact-form/useContactForm.svelte';

  interface Props {
    form: ContactAnswer | null;
  }

  const { form }: Props = $props();
</script>

<ContactView answer={form} />
