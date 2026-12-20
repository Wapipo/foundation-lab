<script setup>
import { ref, onMounted } from 'vue';
import { api } from '../api.js';
import { useRoute } from '../composables/useRoute.js';
import { formatDate } from '../format.js';

const props = defineProps({ id: { type: String, required: true } });
const emit = defineEmits(['changed']);
const { go } = useRoute();

const entry = ref(null);
const loading = ref(true);
const error = ref(null);
const confirming = ref(false);
const deleting = ref(false);
const deleteError = ref(null);

async function load() {
  loading.value = true;
  error.value = null;
  try {
    entry.value = (await api.getEntry(props.id)).data;
  } catch (err) {
    error.value = err;
  } finally {
    loading.value = false;
  }
}
onMounted(load);

async function remove() {
  deleting.value = true;
  deleteError.value = null;
  try {
    await api.deleteEntry(props.id);
    emit('changed');
    go({}, { replace: true }); // replace: Back should not return to a deleted entry
  } catch (err) {
    deleteError.value = err.message;
    deleting.value = false;
  }
}

// Text fields we show, in order. Rendered with {{ }} so any HTML in them is
// shown as plain text, never run (no v-html = no XSS).
const SECTIONS = [
  ['error_message', 'Error message', true],
  ['context', 'Context', false],
  ['root_cause', 'Root cause', false],
  ['fix', 'Fix', false],
];
</script>

<template>
  <button class="btn link back" @click="go({})">← All entries</button>

  <section v-if="loading" class="state">Loading…</section>

  <section v-else-if="error" class="state error" role="alert">
    <p v-if="error.status === 404">This entry does not exist (it may have been deleted).</p>
    <p v-else>{{ error.message }}</p>
    <button v-if="error.status !== 404" class="btn" @click="load">Try again</button>
  </section>

  <article v-else-if="entry" class="detail">
    <div class="entry-head">
      <h1>{{ entry.title }}</h1>
      <span class="badge" :class="`status-${entry.status}`">{{ entry.status }}</span>
    </div>
    <p class="muted">
      Logged {{ formatDate(entry.created_at) }}
      <template v-if="entry.updated_at !== entry.created_at"> · updated {{ formatDate(entry.updated_at) }}</template>
    </p>
    <div v-if="entry.tags.length" class="tags">
      <a
        v-for="t in entry.tags"
        :key="t"
        class="tag"
        :href="`?tag=${encodeURIComponent(t)}`"
        @click.prevent="go({ tag: t })"
      >{{ t }}</a>
    </div>

    <template v-for="[field, label, isCode] in SECTIONS" :key="field">
      <section class="field">
        <h2>{{ label }}</h2>
        <pre v-if="isCode" class="code">{{ entry[field] }}</pre>
        <p v-else-if="entry[field]" class="prose">{{ entry[field] }}</p>
        <p v-else class="muted">Not filled in yet.</p>
      </section>
    </template>

    <div class="actions">
      <button class="btn primary" @click="go({ view: 'edit', id: entry.id })">Edit</button>
      <button v-if="!confirming" class="btn danger" @click="confirming = true">Delete</button>
      <span v-else class="confirm" role="alertdialog" aria-label="Confirm delete">
        Delete this entry for good?
        <button class="btn danger" :disabled="deleting" @click="remove">{{ deleting ? 'Deleting…' : 'Yes, delete' }}</button>
        <button class="btn" :disabled="deleting" @click="confirming = false">Cancel</button>
      </span>
    </div>
    <p v-if="deleteError" class="error-text" role="alert">{{ deleteError }}</p>
  </article>
</template>
