<script lang="ts">
  import { untrack } from 'svelte';

  interface Props {
    run: () => void;
  }

  // A `<script>` runs before its own template, so the hook reading context sits one component down.
  const { run }: Props = $props();

  untrack(() => {
    run();
  });
</script>
