<script setup>
import { ref, watch } from 'vue';
import { api } from '../api.js';
import { useRoute } from '../composables/useRoute.js';
import { STATUSES } from '../format.js';

const props = defineProps({ refreshKey: { type: Number, default: 0 } });
const { route, go } = useRoute();

const stats = ref(null);
const failed = ref(false);

async function load() {
  try {
    stats.value = (await api.getStats()).data;
    failed.value = false;
  } catch {
    failed.value = true; // the list shows the real error; the strip just hides
  }
}
watch(() => props.refreshKey, load, { immediate: true });

// Clicking a status card filters the list (click again to clear).
function toggleStatus(status) {
  const next = route.params.status === status ? undefined : status;
  go({ ...route.params, status: next, page: undefined }, { replace: true });
}
</script>

<template>
  <section v-if="stats && !failed" class="stats" aria-label="Summary">
    <div class="stat">
      <span class="stat-value">{{ stats.total }}</span>
      <span class="stat-label">entries</span>
    </div>
    <button
      v-for="s in STATUSES"
      :key="s"
      class="stat stat-button"
      :class="[`status-${s}`, { active: route.params.status === s }]"
      :aria-pressed="route.params.status === s"
      @click="toggleStatus(s)"
    >
      <span class="stat-value">{{ stats.by_status[s] }}</span>
      <span class="stat-label">{{ s }}</span>
    </button>
  </section>
</template>
