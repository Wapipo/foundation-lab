<script setup>
import { computed, ref } from 'vue';
import { useRoute } from './composables/useRoute.js';
import StatsStrip from './components/StatsStrip.vue';
import EntryList from './components/EntryList.vue';
import EntryDetail from './components/EntryDetail.vue';
import EntryForm from './components/EntryForm.vue';

const { route, go } = useRoute();

// Which screen to show comes from ?view=...
const view = computed(() => route.params.view ?? 'list');
const id = computed(() => route.params.id);

// Bumped after any create/edit/delete so the stats strip reloads.
const changes = ref(0);
const onChanged = () => changes.value++;
</script>

<template>
  <header class="topbar">
    <a href="?" class="brand" @click.prevent="go({})">Debug Vault</a>
    <button v-if="view !== 'new'" class="btn primary" @click="go({ view: 'new' })">+ New entry</button>
  </header>

  <main class="container">
    <StatsStrip v-if="view === 'list'" :refresh-key="changes" />

    <EntryList v-if="view === 'list'" />
    <EntryDetail v-else-if="view === 'entry' && id" :id="id" :key="`d${id}`" @changed="onChanged" />
    <EntryForm v-else-if="view === 'new'" key="new" @changed="onChanged" />
    <EntryForm v-else-if="view === 'edit' && id" :id="id" :key="`e${id}`" @changed="onChanged" />
    <section v-else class="state">
      <p>Page not found.</p>
      <button class="btn" @click="go({})">Back to all entries</button>
    </section>
  </main>
</template>
