<script setup>
import { reactive, ref, computed, onMounted } from 'vue';
import { api } from '../api.js';
import { useRoute } from '../composables/useRoute.js';
import { STATUSES } from '../format.js';

// No id = create; with id = edit.
const props = defineProps({ id: { type: String, default: null } });
const emit = defineEmits(['changed']);
const { go } = useRoute();

const isEdit = computed(() => props.id !== null);

const form = reactive({
  title: '',
  error_message: '',
  context: '',
  root_cause: '',
  fix: '',
  status: 'open',
  tagsText: '', // typed as "node, postgres"
});
const fieldErrors = reactive({}); // { title: 'is required', ... }
const formError = ref(null);
const loading = ref(false);
const submitting = ref(false);

onMounted(async () => {
  if (!isEdit.value) return;
  loading.value = true;
  try {
    const { data } = await api.getEntry(props.id);
    for (const key of ['title', 'error_message', 'context', 'root_cause', 'fix', 'status']) {
      form[key] = data[key] ?? '';
    }
    form.tagsText = data.tags.join(', ');
  } catch (err) {
    formError.value = err.status === 404 ? 'This entry does not exist.' : err.message;
  } finally {
    loading.value = false;
  }
});

const parseTags = (text) =>
  [...new Set(text.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))];

// Client-side checks give instant feedback. The server checks again anyway:
// never trust the browser, someone can call the API without this form.
function validate() {
  for (const key of Object.keys(fieldErrors)) delete fieldErrors[key];
  if (!form.title.trim()) fieldErrors.title = 'Title is required';
  else if (form.title.trim().length > 200) fieldErrors.title = 'At most 200 characters';
  if (!form.error_message.trim()) fieldErrors.error_message = 'Error message is required';
  const tags = parseTags(form.tagsText);
  if (tags.length > 10) fieldErrors.tags = 'At most 10 tags';
  else if (tags.some((t) => !/^[a-z0-9][a-z0-9.+#_-]{0,49}$/.test(t))) {
    fieldErrors.tags = 'Tags: letters, numbers and . + # _ - only, no spaces';
  }
  return Object.keys(fieldErrors).length === 0;
}

async function submit() {
  formError.value = null;
  if (!validate()) return;
  submitting.value = true;
  const payload = {
    title: form.title,
    error_message: form.error_message,
    context: form.context,
    root_cause: form.root_cause,
    fix: form.fix,
    status: form.status,
    tags: parseTags(form.tagsText),
  };
  try {
    const { data } = isEdit.value
      ? await api.updateEntry(props.id, payload)
      : await api.createEntry(payload);
    emit('changed');
    go({ view: 'entry', id: data.id }, { replace: true });
  } catch (err) {
    // Show server validation errors next to the right field.
    for (const d of err.details ?? []) fieldErrors[d.field] = d.message;
    formError.value = err.message;
  } finally {
    submitting.value = false;
  }
}

function cancel() {
  go(isEdit.value ? { view: 'entry', id: props.id } : {});
}
</script>

<template>
  <button class="btn link back" @click="cancel">← Cancel</button>
  <h1>{{ isEdit ? 'Edit entry' : 'New entry' }}</h1>

  <section v-if="loading" class="state">Loading…</section>

  <form v-else class="form" novalidate @submit.prevent="submit">
    <p v-if="formError" class="state error" role="alert">{{ formError }}</p>

    <label class="label" for="f-title">Title *</label>
    <input id="f-title" v-model="form.title" class="input" maxlength="200" placeholder="Port already in use"
      :aria-invalid="!!fieldErrors.title" />
    <p v-if="fieldErrors.title" class="error-text">{{ fieldErrors.title }}</p>

    <label class="label" for="f-error">Error message *</label>
    <textarea id="f-error" v-model="form.error_message" class="input code" rows="4"
      placeholder="Error: listen EADDRINUSE: address already in use :::3000" :aria-invalid="!!fieldErrors.error_message" />
    <p v-if="fieldErrors.error_message" class="error-text">{{ fieldErrors.error_message }}</p>

    <label class="label" for="f-context">Context</label>
    <textarea id="f-context" v-model="form.context" class="input" rows="2" placeholder="What were you doing? Which tool?" />
    <p v-if="fieldErrors.context" class="error-text">{{ fieldErrors.context }}</p>

    <label class="label" for="f-cause">Root cause</label>
    <textarea id="f-cause" v-model="form.root_cause" class="input" rows="3" placeholder="Why did it happen?" />
    <p v-if="fieldErrors.root_cause" class="error-text">{{ fieldErrors.root_cause }}</p>

    <label class="label" for="f-fix">Fix</label>
    <textarea id="f-fix" v-model="form.fix" class="input" rows="3" placeholder="What made it go away?" />
    <p v-if="fieldErrors.fix" class="error-text">{{ fieldErrors.fix }}</p>

    <div class="row">
      <div>
        <label class="label" for="f-status">Status</label>
        <select id="f-status" v-model="form.status" class="input">
          <option v-for="s in STATUSES" :key="s" :value="s">{{ s }}</option>
        </select>
      </div>
      <div class="grow">
        <label class="label" for="f-tags">Tags (comma separated)</label>
        <input id="f-tags" v-model="form.tagsText" class="input" placeholder="node, postgres"
          :aria-invalid="!!fieldErrors.tags" />
        <p v-if="fieldErrors.tags" class="error-text">{{ fieldErrors.tags }}</p>
      </div>
    </div>

    <div class="actions">
      <button type="submit" class="btn primary" :disabled="submitting">
        {{ submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create entry' }}
      </button>
      <button type="button" class="btn" :disabled="submitting" @click="cancel">Cancel</button>
    </div>
  </form>
</template>
