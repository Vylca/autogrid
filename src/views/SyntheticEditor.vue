<script setup>
// Synthetic skills grid: each category gets one acquisition level directly.
// A category is stored with a single row: its level aimed at and its description.
import { nextTick, ref } from 'vue';
import { t, lang } from '../lib/i18n.js';
import { CECRL_LEVELS, newCategory, newRow, presetLevels } from '../lib/model.js';
import { formatNumber } from '../lib/scoring.js';
import ImportanceStepper from '../components/ImportanceStepper.vue';
import ColorValues from '../components/ColorValues.vue';
import DescriptorPicker from '../components/DescriptorPicker.vue';
import Icon from '../components/Icon.vue';

const props = defineProps({ grid: Object, info: Object, locked: Boolean });

const pts = (v) => t('common.points', { n: v, v: formatNumber(v, lang.value) });
const root = ref(null);

// makeSynthetic gives every category its row.
const rowOf = (cat) => cat.rows[0];

async function addCategory() {
  const levels = presetLevels(props.grid.presetId);
  const cat = newCategory(t('grid.categoryN', { n: props.grid.categories.length + 1 }));
  cat.rows = [newRow(levels[levels.length - 1] || '')];
  props.grid.categories.push(cat);
  await nextTick();
  root.value?.querySelector(`[data-cat="${cat.id}"]`)?.select();
}

function removeCategory(i) {
  const cats = props.grid.categories;
  if (cats.length <= 1) return;
  const cat = cats[i];
  if ((cat.rows[0]?.descriptor || cat.name) && !window.confirm(t('grid.confirmDeleteCategory', { name: cat.name || t('common.untitled') }))) return;
  cats.splice(i, 1);
}

function moveCategory(i, d) {
  const list = props.grid.categories;
  const j = i + d;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
}

function insertDescriptor(row, text) {
  row.descriptor = row.descriptor ? `${row.descriptor}\n${text}` : text;
}
</script>

<template>
  <div ref="root" class="syn-editor">
    <template v-for="(cat, i) in props.grid.categories" :key="cat.id">
    <div v-if="rowOf(cat)" class="syn-cat">
      <div class="syn-head">
        <input v-model="cat.name" class="input syn-name" :data-cat="cat.id" :placeholder="t('grid.categoryName')" />
        <select v-model="rowOf(cat).level" class="input lvl-select" :aria-label="t('grid.level')" :title="t('grid.syntheticLevel')">
          <option value="">–</option>
          <option v-for="l in CECRL_LEVELS" :key="l" :value="l">{{ l }}</option>
        </select>
        <ImportanceStepper v-model="cat.importance" :disabled="props.locked" />
        <strong class="syn-pts">{{ pts(props.info.catMax[cat.id] || 0) }}</strong>
        <div v-if="!props.locked" class="row-actions">
          <button class="icon-btn" :disabled="i === 0" :title="t('common.moveUp')" @click="moveCategory(i, -1)"><Icon name="up" :size="16" /></button>
          <button class="icon-btn" :disabled="i === props.grid.categories.length - 1" :title="t('common.moveDown')" @click="moveCategory(i, 1)"><Icon name="down" :size="16" /></button>
          <button class="icon-btn danger" :disabled="props.grid.categories.length <= 1" :title="t('grid.deleteCategory')" @click="removeCategory(i)"><Icon name="trash" :size="16" /></button>
        </div>
      </div>
      <div class="syn-body">
        <textarea v-model="rowOf(cat).descriptor" class="input" rows="2" :placeholder="t('grid.syntheticDescription')"></textarea>
        <div class="syn-side">
          <ColorValues :max="props.info.catMax[cat.id] || 0" />
          <DescriptorPicker compact :level="rowOf(cat).level" @insert="(txt) => insertDescriptor(rowOf(cat), txt)" />
        </div>
      </div>
    </div>
    </template>
    <div v-if="!props.locked" class="syn-add">
      <button class="btn small" @click="addCategory"><Icon name="plus" :size="16" /> {{ t('grid.addCategory') }}</button>
    </div>
  </div>
</template>

<style scoped>
.syn-editor {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 16px;
  container-type: inline-size;
}
.syn-cat {
  padding: 12px 14px;
  border: 1px solid var(--rule);
  border-left: 4px solid var(--accent);
  border-radius: var(--radius);
  background: var(--surface);
}
.syn-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
}
.syn-name {
  flex: 1 1 220px;
  min-width: 0;
  font-weight: 800;
  font-size: 16px;
}
.lvl-select {
  width: 84px;
  font-weight: 800;
  color: var(--accent-ink);
}
.syn-pts {
  min-width: 64px;
  color: var(--accent-ink);
}
.row-actions {
  display: inline-flex;
  gap: 2px;
}
.syn-body {
  display: flex;
  gap: 12px;
  margin-top: 10px;
}
.syn-body textarea {
  flex: 1;
  min-width: 0;
}
.syn-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}
.syn-add {
  margin-top: 2px;
}
@container (max-width: 620px) {
  .syn-body {
    flex-direction: column;
  }
  .syn-side {
    align-items: flex-start;
  }
}
</style>
