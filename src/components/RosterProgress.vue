<script setup>
// Progress of the grading above the list of students: graded, started, left.
import { computed } from 'vue';
import { t } from '../lib/i18n.js';
import Icon from './Icon.vue';

// statuses: one score status per student ('complete', 'partial', 'empty', 'absent', 'exempt', 'offtopic').
const props = defineProps({ statuses: { type: Array, default: () => [] } });

const DONE = new Set(['complete', 'offtopic', 'absent', 'exempt']);
const total = computed(() => props.statuses.length);
const done = computed(() => props.statuses.filter((s) => DONE.has(s)).length);
const started = computed(() => props.statuses.filter((s) => s === 'partial').length);
const pct = (n) => (total.value ? (100 * n) / total.value : 0);
</script>

<template>
  <div v-if="total" class="rprog" :class="{ finished: done === total }">
    <div class="rp-text">
      <strong>{{ t('exams.graded', { n: done, total }) }}</strong>
      <span v-if="done === total" class="rp-done"><Icon name="check" :size="14" /> {{ t('examStatus.done') }}</span>
      <span v-else class="hint">{{ t('examStatus.left', { n: total - done }) }}</span>
    </div>
    <div class="rp-bar" role="progressbar" :aria-valuenow="done" :aria-valuemin="0" :aria-valuemax="total">
      <span class="rp-done-bar" :style="{ width: pct(done) + '%' }"></span>
      <span class="rp-started-bar" :style="{ width: pct(started) + '%' }"></span>
    </div>
  </div>
</template>

<style scoped>
.rprog {
  padding: 10px 12px 11px;
  border-bottom: 1px solid var(--rule);
}
.rp-text {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
  font-size: 13.5px;
}
.rp-done {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: #15803d;
  font-weight: 800;
}
.rp-bar {
  display: flex;
  height: 8px;
  border-radius: 999px;
  background: var(--rule);
  overflow: hidden;
}
.rp-done-bar {
  background: #d97706;
  transition: width 0.25s ease;
}
.finished .rp-done-bar {
  background: #16a34a;
}
.rp-started-bar {
  background: repeating-linear-gradient(135deg, #f5c27a 0 4px, #fbe3bf 4px 8px);
  transition: width 0.25s ease;
}
</style>
