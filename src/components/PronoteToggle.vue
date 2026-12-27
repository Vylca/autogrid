<script setup>
// Says whether the marks of an assessment have been entered in Pronote.
// exam.pronoteAt: date of entry (YYYY-MM-DD), empty if not entered yet.
import { computed } from 'vue';
import { t, formatDate } from '../lib/i18n.js';
import Icon from './Icon.vue';

const props = defineProps({ exam: Object, small: Boolean });
const done = computed(() => !!props.exam.pronoteAt);

function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function toggle() {
  props.exam.pronoteAt = done.value ? null : localToday();
}
</script>

<template>
  <button
    type="button"
    class="pronote"
    :class="{ done, small: props.small }"
    :aria-pressed="done"
    :title="done ? t('pronote.doneTitle', { date: formatDate(props.exam.pronoteAt) }) : t('pronote.todoTitle')"
    @click.stop="toggle"
    @keydown.enter.stop
  >
    <span class="box"><Icon v-if="done" name="check" :size="props.small ? 12 : 14" /></span>
    <span>{{ done ? t('pronote.done') : t('pronote.todo') }}</span>
  </button>
</template>

<style scoped>
.pronote {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 12px 0 9px;
  border: 1.5px dashed var(--rule-strong);
  border-radius: 999px;
  background: var(--surface);
  color: var(--ink-2);
  font: inherit;
  font-size: 13.5px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}
.pronote:hover {
  border-color: #15803d;
  color: #15803d;
}
.box {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 17px;
  height: 17px;
  border: 2px solid currentColor;
  border-radius: 5px;
}
.pronote.done {
  border: 1.5px solid #15803d;
  background: #dcfce7;
  color: #14532d;
}
.pronote.done .box {
  border-color: #15803d;
  background: #15803d;
  color: #fff;
}
.pronote.small {
  /* Same width checked or not, so the cards stay aligned. */
  min-width: 116px;
  height: 28px;
  padding: 0 10px 0 7px;
  gap: 6px;
  font-size: 12.5px;
}
.pronote.small .box {
  width: 15px;
  height: 15px;
}
</style>
