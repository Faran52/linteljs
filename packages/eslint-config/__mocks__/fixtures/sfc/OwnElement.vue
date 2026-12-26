<script lang="ts">
import { defineComponent } from 'vue';

export default defineComponent({
  mounted() {
    this.$el.focus();
  },
});
</script>

<template>
  <input
    id="name"
    type="text"
  >
</template>
