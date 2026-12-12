<script setup>
// Tasks × classes: one row per grid, one column per class. Each cell shows the
// assessments of that grid in that class, coloured by progress, with their
// average. An empty cell creates the assessment.
import { computed } from 'vue';
import { t, lang, formatDate } from '../lib/i18n.js';
import { formatNumber } from '../lib/scoring.js';
import { classColor } from '../lib/organize.js';
import { gridActivities } from '../lib/activities.js';
import ActivityBadges from '../components/ActivityBadges.vue';
import Icon from '../components/Icon.vue';

const props = defineProps({
  exams: Array,
  classes: Array,
  grids: Array,
  // (exam) => examProgress result
  progress: Function,
});
const emit = defineEmits(['open', 'create']);

const rows = computed(() => {
  const map = new Map();
  for (const exam of props.exams) {
    const source = props.grids.find((g) => g.id === exam.sourceGridId);
    const key = source ? source.id : `copy:${exam.grid.name}`;
    if (!map.has(key)) map.set(key, { key, name: (source || exam.grid).name || t('common.untitled'), grid: source || null, activities: gridActivities(source || exam.grid), byClass: {} });
    const row = map.get(key);
    (row.byClass[exam.classId] ||= []).push(exam);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }));
});

function avgText(exam) {
  const p = props.progress(exam);
  return p.avg === null ? '–' : formatNumber(p.avg, lang.value, 1);
}
</script>

<template>
  <div class="xt-wrap">
    <table class="xt">
      <thead>
        <tr>
          <th class="xt-grid">{{ t('exams.grid') }}</th>
          <th v-for="c in props.classes" :key="c.id" class="xt-class" :style="{ '--cc': classColor(c) }">
            <span class="xt-cname">{{ c.name }}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in rows" :key="r.key">
          <th class="xt-grid">
            <span class="xt-gname">{{ r.name }}</span>
            <ActivityBadges :list="r.activities" small />
          </th>
          <td v-for="c in props.classes" :key="c.id" class="xt-cell">
            <button
              v-for="e in r.byClass[c.id] || []"
              :key="e.id"
              type="button"
              class="xt-exam"
              :class="'st-' + (props.progress(e).status || 'todo')"
              :title="`${e.name} · ${formatDate(e.date)}`"
              @click="emit('open', e)"
            >
              <span class="xt-avg">{{ avgText(e) }}</span>
              <span class="xt-st">{{ props.progress(e).status === 'progress' ? t('examStatus.left', { n: props.progress(e).left }) : t('examStatus.' + (props.progress(e).status || 'todo')) }}</span>
            </button>
            <button
              v-if="!(r.byClass[c.id] || []).length && r.grid"
              type="button"
              class="xt-add"
              :title="t('table.add', { name: c.name })"
              @click="emit('create', { classId: c.id, gridId: r.grid.id })"
            >
              <Icon name="plus" :size="15" />
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.xt-wrap {
  overflow: auto;
  border: 1px solid var(--rule);
  border-radius: var(--radius);
  background: var(--surface);
}
.xt {
  width: 100%;
  border-collapse: collapse;
}
.xt th,
.xt td {
  border-bottom: 1px solid var(--rule);
  border-right: 1px solid var(--rule);
  padding: 8px 10px;
  vertical-align: middle;
}
.xt thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--paper);
  font-size: 14px;
}
th.xt-grid {
  min-width: 220px;
  text-align: left;
  font-weight: 700;
}
tbody th.xt-grid {
  background: var(--surface);
}
.xt-gname {
  display: block;
  margin-bottom: 4px;
}
.xt-class {
  min-width: 108px;
  text-align: center;
  border-top: 5px solid var(--cc) !important;
}
.xt-cname {
  font-weight: 800;
  color: color-mix(in srgb, var(--cc) 80%, black);
}
.xt-cell {
  text-align: center;
}
.xt-exam {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  min-width: 84px;
  margin: 2px;
  padding: 5px 8px;
  border: 1.5px solid var(--sc);
  border-radius: 8px;
  background: color-mix(in srgb, var(--sc) 14%, var(--surface));
  color: var(--ink);
  cursor: pointer;
}
.xt-exam:hover {
  background: color-mix(in srgb, var(--sc) 26%, var(--surface));
}
.xt-avg {
  font-size: 17px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.xt-st {
  font-size: 11.5px;
  font-weight: 700;
  color: color-mix(in srgb, var(--sc) 75%, black);
}
.st-todo {
  --sc: #8a93a6;
}
.st-progress {
  --sc: #d97706;
}
.st-done {
  --sc: #16a34a;
}
.xt-add {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1.5px dashed var(--rule-strong);
  border-radius: 8px;
  background: none;
  color: var(--ink-3);
  cursor: pointer;
}
.xt-add:hover {
  border-color: var(--accent);
  color: var(--accent);
}
</style>
