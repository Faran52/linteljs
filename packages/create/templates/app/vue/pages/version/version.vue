<script setup lang="ts">
import { useI18n } from 'vue-i18n';

import { ANSWERS, STACK } from '@config/linteljs';

import CodeText from '@ui/code-text/CodeText.vue';

import { styles } from './version.styles';

const { t } = useI18n();
</script>

<template>
  <!-- Recorded when the project was generated: a browser cannot read its machine's Node or package manager. -->
  <main v-bind="styles.page">
    <h1 v-bind="styles.pageTitle">
      {{ t('version') }}
    </h1>
    <p v-bind="styles.pageLede">
      {{ t('versionLede') }}
    </p>

    <section v-bind="styles.section">
      <h2 v-bind="styles.sectionTitle">
        {{ t('versionStack') }}
      </h2>
      <dl v-bind="styles.rows">
        <div
          v-for="entry in STACK"
          :key="entry.name"
          v-bind="styles.row"
        >
          <dt v-bind="styles.key">
            {{ entry.name }}
          </dt>
          <dd v-bind="styles.value">
            {{ entry.version }}
          </dd>
        </div>
      </dl>
    </section>

    <section v-bind="styles.section">
      <h2 v-bind="styles.sectionTitle">
        {{ t('versionAnswers') }}
      </h2>
      <dl v-bind="styles.rows">
        <div
          v-for="entry in ANSWERS"
          :key="entry.label"
          v-bind="styles.row"
        >
          <dt v-bind="styles.key">
            {{ t(entry.label) }}
          </dt>
          <dd v-bind="styles.value">
            {{ entry.value }}
          </dd>
        </div>
      </dl>
      <p v-bind="styles.note">
        <CodeText
          :text="t('versionRecorded', { file: 'linteljs.config.json', command: 'sync' })"
          tone="primary"
        />
      </p>
    </section>
  </main>
</template>
