<script setup>
// Search field above the list of students while grading.
// Arrows: choose among the results. Enter: open. Escape: clear.
import { ref } from 'vue';
import { t } from '../lib/i18n.js';
import Icon from './Icon.vue';

const props = defineProps({ modelValue: { type: String, default: '' } });
const emit = defineEmits(['update:modelValue', 'move', 'pick']);
const input = ref(null);

function onKey(e) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    emit('move', e.key === 'ArrowDown' ? 1 : -1);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    emit('pick');
  } else if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    if (props.modelValue) emit('update:modelValue', '');
    else input.value?.blur();
  }
}

function clear() {
  emit('update:modelValue', '');
  input.value?.focus();
}

defineExpose({
  focus: () => {
    input.value?.focus();
    input.value?.select();
  },
  blur: () => input.value?.blur(),
});
</script>

<template>
  <label class="rsearch">
    <Icon name="search" :size="15" />
    <input
      ref="input"
      type="text"
      spellcheck="false"
      autocomplete="off"
      :value="props.modelValue"
      :placeholder="t('grading.searchStudent')"
      :title="t('grading.searchStudentHint')"
      @input="emit('update:modelValue', $event.target.value)"
      @keydown="onKey"
    />
    <button v-if="props.modelValue" type="button" class="rs-clear" :title="t('common.clear')" @mousedown.prevent @click="clear"><Icon name="x" :size="13" /></button>
  </label>
</template>

<style scoped>
.rsearch {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 8px 8px 2px;
  padding: 0 6px 0 9px;
  height: 34px;
  border: 1px solid var(--rule-strong);
  border-radius: 7px;
  background: var(--surface);
  color: var(--ink-3);
}
.rsearch:focus-within {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-soft);
  color: var(--accent-ink);
}
.rsearch input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: 0;
  outline: none;
  background: none;
  color: var(--ink);
  font: inherit;
  font-size: 14px;
}
.rs-clear {
  display: inline-flex;
  padding: 4px;
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--ink-3);
  cursor: pointer;
}
.rs-clear:hover {
  background: var(--paper);
  color: var(--ink);
}
</style>
