<script lang="ts">
  import { storeProvider } from '#lib/providers/store/storeProvider.ts';

  import type { Component } from 'svelte';

  interface Props {
    component: Component;
  }

  const { component: Shown }: Props = $props();

  storeProvider();
</script>

<Shown />
