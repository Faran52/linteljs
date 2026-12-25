<script lang="ts">
  import { enhance } from '$app/forms';

  import { m } from '@i18n/i18n';

  import Button from '@ui/button/Button.svelte';
  import TextInput from '@ui/text-input/TextInput.svelte';

  import { styles } from './ContactView.styles';
  import { type ContactAnswer, useContactForm } from './use-contact-form/useContactForm.svelte';

  interface Props {
    answer: ContactAnswer | null;
  }

  const { answer }: Props = $props();

  const form = useContactForm(() => {
    return answer;
  }, (key) => {
    return m[key]();
  });
</script>

<main {...styles.page}>
  <h1 {...styles.pageTitle}>{m.contact()}</h1>
  <p {...styles.pageLede}>{m.contactLede()}</p>

  {#if form.sent}
    <p {...styles.sent} role="status">{m.contactSent()}</p>
  {:else}
    <form method="post" novalidate {@attach enhance(form.onSend)}>
      <TextInput {...form.fields.email} />
      <TextInput {...form.fields.message} />
      <Button type="submit" disabled={form.submitting}>{m.contactSend()}</Button>
      {#if form.failed}
        <p {...styles.failed} role="alert">{m.contactSendFailed()}</p>
      {/if}
    </form>
  {/if}
</main>
