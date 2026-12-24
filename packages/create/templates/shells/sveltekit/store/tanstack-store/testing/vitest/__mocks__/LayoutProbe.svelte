<script lang="ts">
  import CounterProbe from './CounterProbe.svelte';

  import type { Component, Snippet } from 'svelte';

  interface LayoutProps {
    children: Snippet;
  }

  interface Props {
    layout: Component<LayoutProps>;
  }

  const { layout: Layout }: Props = $props();
</script>

<Layout>
  <CounterProbe />
</Layout>
