// List state for the entry list: filters (from the URL), results, loading and error.
import { ref, computed, watch } from 'vue';
import { api } from '../api.js';
import { useRoute } from './useRoute.js';

export function useEntries() {
  const { route, go } = useRoute();

  const entries = ref([]);
  const meta = ref(null);
  const loading = ref(false);
  const error = ref(null);

  // The filters ARE the URL query, so there is one source of truth.
  const filters = computed(() => ({
    q: route.params.q ?? '',
    tag: route.params.tag ?? '',
    status: route.params.status ?? '',
    page: Number(route.params.page) || 1,
  }));

  // If you type fast, an older slow response could arrive AFTER a newer one.
  // Each load gets a number; only the latest one may update the screen.
  let latest = 0;
  async function load() {
    const mine = ++latest;
    loading.value = true;
    error.value = null;
    try {
      const { q, tag, status, page } = filters.value;
      const res = await api.listEntries({ q, tag, status, page: page > 1 ? page : undefined });
      if (mine !== latest) return;
      entries.value = res.data;
      meta.value = res.meta;
    } catch (err) {
      if (mine === latest) error.value = err;
    } finally {
      if (mine === latest) loading.value = false;
    }
  }

  // Changing a filter resets to page 1; changing page keeps the filters.
  function setFilters(patch) {
    go({ ...route.params, ...patch, page: undefined }, { replace: true });
  }
  function setPage(page) {
    go({ ...route.params, page: page > 1 ? page : undefined });
  }

  watch(filters, load, { immediate: true });

  return { entries, meta, loading, error, filters, setFilters, setPage, reload: load };
}
