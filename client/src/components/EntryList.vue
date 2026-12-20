<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { api } from '../api.js';
import { useEntries } from '../composables/useEntries.js';
import { useRoute } from '../composables/useRoute.js';
import { formatDate, STATUSES } from '../format.js';

const { entries, meta, loading, error, filters, setFilters, setPage, reload } = useEntries();
const { go } = useRoute();

// --- search box with a 300 ms debounce ---
const searchText = ref(filters.value.q);
let timer;
watch(searchText, (text) => {
  clearTimeout(timer);
  timer = setTimeout(() => setFilters({ q: text.trim() }), 300);
});
// If the URL changes (Back button), update the box too.
watch(() => filters.value.q, (q) => {
  if (q !== searchText.value.trim()) searchText.value = q;
});
onBeforeUnmount(() => clearTimeout(timer));

// --- tag dropdown options ---
const tags = ref([]);
onMounted(async () => {
  try {
    tags.value = (await api.listTags()).data.filter((t) => t.entry_count > 0);
  } catch {
    tags.value = []; // filter just shows "All tags"
  }
});

const hasFilters = () => filters.value.q || filters.value.tag || filters.value.status;
function clearFilters() {
  searchText.value = '';
  setFilters({ q: undefined, tag: undefined, status: undefined });
}
</script>

<template>
  <section class="filters" aria-label="Filters">
    <input
      v-model="searchText"
      type="search"
      class="input search"
      placeholder="Search errors, causes and fixes…"
      aria-label="Search"
      maxlength="200"
    />
    <select class="input" :value="filters.tag" aria-label="Tag" @change="setFilters({ tag: $event.target.value })">
      <option value="">All tags</option>
      <option v-for="t in tags" :key="t.name" :value="t.name">{{ t.name }} ({{ t.entry_count }})</option>
    </select>
    <select class="input" :value="filters.status" aria-label="Status" @change="setFilters({ status: $event.target.value })">
      <option value="">Any status</option>
      <option v-for="s in STATUSES" :key="s" :value="s">{{ s }}</option>
    </select>
  </section>

  <!-- Error state -->
  <section v-if="error" class="state error" role="alert">
    <p>{{ error.message }}</p>
    <button class="btn" @click="reload">Try again</button>
  </section>

  <!-- First load -->
  <section v-else-if="loading && !meta" class="state">Loading entries…</section>

  <!-- Empty states -->
  <section v-else-if="meta && meta.total === 0" class="state">
    <template v-if="hasFilters()">
      <p>No entries match these filters.</p>
      <button class="btn" @click="clearFilters">Clear filters</button>
    </template>
    <template v-else>
      <p>Your vault is empty. Log the first bug you fixed.</p>
      <button class="btn primary" @click="go({ view: 'new' })">+ New entry</button>
    </template>
  </section>

  <!-- Results -->
  <template v-else-if="meta">
    <p class="muted result-count" aria-live="polite">
      {{ meta.total }} {{ meta.total === 1 ? 'entry' : 'entries' }}
      <span v-if="loading"> · updating…</span>
    </p>
    <ul class="entry-list" :class="{ dim: loading }">
      <li v-for="e in entries" :key="e.id">
        <a class="entry-card" :href="`?view=entry&id=${e.id}`" @click.prevent="go({ view: 'entry', id: e.id })">
          <div class="entry-head">
            <h2 class="entry-title">{{ e.title }}</h2>
            <span class="badge" :class="`status-${e.status}`">{{ e.status }}</span>
          </div>
          <code class="entry-error">{{ e.error_message }}</code>
          <div class="entry-foot">
            <span class="tags">
              <span v-for="t in e.tags" :key="t" class="tag">{{ t }}</span>
            </span>
            <time class="muted" :datetime="e.created_at">{{ formatDate(e.created_at) }}</time>
          </div>
        </a>
      </li>
    </ul>

    <nav v-if="meta.pages > 1" class="pager" aria-label="Pages">
      <button class="btn" :disabled="meta.page <= 1" @click="setPage(meta.page - 1)">← Newer</button>
      <span class="muted">Page {{ meta.page }} of {{ meta.pages }}</span>
      <button class="btn" :disabled="meta.page >= meta.pages" @click="setPage(meta.page + 1)">Older →</button>
    </nav>
  </template>
</template>
