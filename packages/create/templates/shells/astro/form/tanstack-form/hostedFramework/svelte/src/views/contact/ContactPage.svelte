<script lang="ts">
  import Button from '@ui/button/Button.svelte';
  import TextInput from '@ui/text-input/TextInput.svelte';

  import { styles } from './ContactView.styles';
  import { useContactForm } from './use-contact-form/useContactForm';

  import type { ContactCopyKey } from './utils/contactCopyUtils';

  interface Props {
    phrase: (key: ContactCopyKey) => string;
  }

  const { phrase }: Props = $props();

  const form = useContactForm((key) => {
    return phrase(key);
  });
</script>

<main {...styles.page}>
  <h1 {...styles.pageTitle}>{phrase('contact')}</h1>
  <p {...styles.pageLede}>{phrase('contactLede')}</p>

  {#if form.sent}
    <p {...styles.sent} role="status">{phrase('contactSent')}</p>
  {:else}
    <form novalidate onsubmit={form.onSubmit}>
      <TextInput {...form.fields.email} />
      <TextInput {...form.fields.message} />
      <Button type="submit" disabled={!form.canSubmit}>{phrase('contactSend')}</Button>
      {#if form.failed}
        <p {...styles.failed} role="alert">{phrase('contactSendFailed')}</p>
      {/if}
    </form>
  {/if}
</main>
