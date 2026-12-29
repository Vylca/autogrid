<script setup>
// Highlighters of the paper copy: a colour, what it shows. Printed on the grid.
import { nextTick, ref } from 'vue';
import { t } from '../lib/i18n.js';
import { MARKER_COLORS, markerColor, markersOf, addMarker } from '../lib/markers.js';
import Icon from './Icon.vue';

const props = defineProps({ grid: Object });
const root = ref(null);

async function add() {
  const m = addMarker(props.grid);
  await nextTick();
  root.value?.querySelector(`[data-mk="${m.id}"]`)?.focus();
}

function remove(i) {
  props.grid.markers.splice(i, 1);
}
</script>

<template>
  <div ref="root" class="mk-row">
    <span class="mk-title" :title="t('markers.hint')">{{ t('markers.title') }}</span>
    <div v-for="(m, i) in markersOf(props.grid)" :key="m.id" class="mk-item" :style="{ '--mk': markerColor(m.color) }">
      <span class="mk-swatch"></span>
      <select v-model="m.color" class="mk-color" :aria-label="t('markers.color')">
        <option v-for="c in MARKER_COLORS" :key="c.key" :value="c.key">{{ t('markers.c.' + c.key) }}</option>
      </select>
      <input v-model="m.label" class="input mk-label" :data-mk="m.id" :placeholder="t('markers.placeholder')" @keydown.enter.prevent="add" />
      <button type="button" class="mk-del" :title="t('common.delete')" @click="remove(i)"><Icon name="x" :size="14" /></button>
    </div>
    <button type="button" class="btn small mk-add" @click="add"><Icon name="plus" :size="15" /> {{ t('markers.add') }}</button>
  </div>
</template>

<style scoped>
.mk-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding-bottom: 14px;
  margin-bottom: 14px;
  border-bottom: 1px solid var(--rule);
}
.mk-title {
  margin-right: 4px;
  font-size: 14px;
  font-weight: 700;
  color: var(--ink-2);
  cursor: help;
}
.mk-item {
  display: flex;
  align-items: center;
  gap: 0;
  height: 34px;
  padding-left: 6px;
  border: 1.5px solid color-mix(in srgb, var(--mk) 70%, #555);
  border-radius: 8px;
  background: color-mix(in srgb, var(--mk) 22%, var(--surface));
}
.mk-swatch {
  width: 18px;
  height: 18px;
  border-radius: 4px;
  background: var(--mk);
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.15);
}
.mk-color {
  height: 100%;
  padding: 0 2px 0 6px;
  border: 0;
  background: none;
  color: var(--ink);
  font: inherit;
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
}
.mk-label {
  width: 190px;
  height: 26px;
  margin: 0 2px 0 4px;
  font-size: 13.5px;
}
.mk-del {
  display: inline-flex;
  margin-right: 3px;
  padding: 4px;
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--ink-3);
  cursor: pointer;
}
.mk-del:hover {
  background: var(--surface);
  color: var(--danger);
}
</style>
