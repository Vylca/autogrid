<script setup>
import { computed, nextTick, ref } from 'vue';
import { t, lang } from '../lib/i18n.js';
import { CECRL_LEVELS, newLevel, newCriterion } from '../lib/model.js';
import {
  criterionMax,
  cellPoints,
  setCellPoints,
  resetCellPoints,
  ensureCell,
  isTopLevel,
  isCellPinned,
  critCategoriesOf,
  critHeaderGroups,
  sortCriteria,
} from '../lib/bareme.js';
import { uid } from '../lib/model.js';
import { formatNumber } from '../lib/scoring.js';
import ImportanceStepper from '../components/ImportanceStepper.vue';
import WeightInput from '../components/WeightInput.vue';
import DescriptorPicker from '../components/DescriptorPicker.vue';
import Icon from '../components/Icon.vue';

const props = defineProps({ grid: Object, info: Object, locked: Boolean });

const pts = (v) => t('common.points', { n: v, v: formatNumber(v, lang.value) });

function suggestLevel() {
  const used = new Set(props.grid.levels.map((l) => l.level));
  const lowest = props.grid.levels[props.grid.levels.length - 1];
  const i = lowest ? CECRL_LEVELS.indexOf(lowest.level) - 1 : 4;
  if (i >= 0 && !used.has(CECRL_LEVELS[i])) return CECRL_LEVELS[i];
  return CECRL_LEVELS.find((l) => !used.has(l)) || 'A1';
}
const addLevelValue = ref(suggestLevel());

function addLevel() {
  const lvl = newLevel(addLevelValue.value);
  // Keep levels sorted from the highest to the lowest.
  const rank = CECRL_LEVELS.indexOf(lvl.level);
  let pos = props.grid.levels.findIndex((l) => CECRL_LEVELS.indexOf(l.level) < rank);
  if (pos === -1) pos = props.grid.levels.length;
  props.grid.levels.splice(pos, 0, lvl);
  addLevelValue.value = suggestLevel();
}

function removeLevel(i) {
  const lvl = props.grid.levels[i];
  const hasText = Object.values(props.grid.cells[lvl.id] || {}).some((c) => c.descriptor);
  if (hasText && !window.confirm(t('grid.confirmDeleteLevel', { level: lvl.level }))) return;
  props.grid.levels.splice(i, 1);
  delete props.grid.cells[lvl.id];
  addLevelValue.value = suggestLevel();
}

function moveLevel(i, d) {
  const j = i + d;
  const levels = props.grid.levels;
  if (j < 0 || j >= levels.length) return;
  [levels[i], levels[j]] = [levels[j], levels[i]];
}

// Categories: the criteria of each category, in the order of the grid.
const cats = computed(() => critCategoriesOf(props.grid));
const critsOf = (cat) => props.grid.criteria.filter((c) => c.categoryId === cat.id);
const headers = computed(() => critHeaderGroups(props.grid, props.info));
const editorRoot = ref(null);

async function addCriterion(cat = null) {
  const c = newCriterion('');
  if (cat) c.categoryId = cat.id;
  props.grid.criteria.push(c);
  sortCriteria(props.grid);
  await nextTick();
  editorRoot.value?.querySelector(`[data-crit="${c.id}"]`)?.focus();
}

function removeCriterion(i) {
  const c = props.grid.criteria[i];
  const hasText = props.grid.levels.some((l) => props.grid.cells[l.id]?.[c.id]?.descriptor);
  if ((c.name || hasText) && !window.confirm(t('grid.confirmDeleteCriterion', { name: c.name || t('common.untitled') }))) return;
  props.grid.criteria.splice(i, 1);
  for (const row of Object.values(props.grid.cells)) delete row[c.id];
}

// Up or down inside its category.
function moveInCategory(c, d) {
  const list = props.grid.criteria;
  const i = list.indexOf(c);
  let j = i + d;
  while (j >= 0 && j < list.length && list[j].categoryId !== c.categoryId) j += d;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
}

function setCategory(c, catId) {
  c.categoryId = catId;
  sortCriteria(props.grid);
}

async function addCategory() {
  const cat = { id: uid(), name: t('grid.categoryN', { n: cats.value.length + 1 }), importance: 0 };
  props.grid.critCategories.push(cat);
  const c = { ...newCriterion(''), categoryId: cat.id };
  props.grid.criteria.push(c);
  await nextTick();
  editorRoot.value?.querySelector(`[data-cat="${cat.id}"]`)?.select();
}

function removeCategory(cat) {
  const list = critsOf(cat);
  if (cats.value.length <= 1) return;
  const key = list.length ? 'grid.confirmDeleteCategoryCriteria' : 'grid.confirmDeleteCategory';
  if (!window.confirm(t(key, { name: cat.name || t('common.untitled'), n: list.length }))) return;
  for (const c of list) {
    props.grid.criteria.splice(props.grid.criteria.indexOf(c), 1);
    for (const row of Object.values(props.grid.cells)) delete row[c.id];
  }
  props.grid.critCategories.splice(props.grid.critCategories.indexOf(cat), 1);
}

function moveCategory(i, d) {
  const list = props.grid.critCategories;
  const j = i + d;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  sortCriteria(props.grid);
}

function moveCriterion(i, d) {
  const j = i + d;
  const list = props.grid.criteria;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
}

function cellText(levelId, critId) {
  return props.grid.cells?.[levelId]?.[critId]?.descriptor || '';
}

function setCellText(levelId, critId, value) {
  ensureCell(props.grid, levelId, critId).descriptor = value;
}

function insertDescriptor(levelId, critId, text) {
  const cur = cellText(levelId, critId);
  setCellText(levelId, critId, cur ? `${cur}\n${text}` : text);
}
</script>

<template>
  <div ref="editorRoot" class="pal-editor">
    <div class="two">
      <section class="panel">
        <div class="panel-head">
          <div>
            <h3>{{ t('grid.levelsTitle') }}</h3>
            <p class="hint">{{ t('grid.levelsHint') }}</p>
          </div>
        </div>
        <div class="lvl-list">
          <div v-for="(l, i) in props.grid.levels" :key="l.id" class="lvl-item">
            <select v-model="l.level" class="input lvl-select">
              <option v-for="x in CECRL_LEVELS" :key="x" :value="x">{{ x }}</option>
            </select>
            <span class="lvl-steps">{{ t('grid.levelShare', { n: props.grid.levels.length - i, total: props.grid.levels.length }) }}</span>
            <div v-if="!props.locked" class="row-actions">
              <button class="icon-btn" :disabled="i === 0" :title="t('common.moveUp')" @click="moveLevel(i, -1)"><Icon name="up" :size="16" /></button>
              <button class="icon-btn" :disabled="i === props.grid.levels.length - 1" :title="t('common.moveDown')" @click="moveLevel(i, 1)"><Icon name="down" :size="16" /></button>
              <button class="icon-btn danger" :title="t('grid.deleteLevel')" @click="removeLevel(i)"><Icon name="trash" :size="16" /></button>
            </div>
          </div>
        </div>
        <div v-if="!props.locked" class="add-inline">
          <select v-model="addLevelValue" class="input lvl-select">
            <option v-for="x in CECRL_LEVELS" :key="x" :value="x">{{ x }}</option>
          </select>
          <button class="btn small" @click="addLevel"><Icon name="plus" :size="16" /> {{ t('grid.addLevel') }}</button>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div>
            <h3>{{ t('grid.criteriaTitle') }}</h3>
            <p class="hint">{{ t('grid.criteriaHint') }}</p>
          </div>
        </div>
        <div v-if="cats.length" class="cat-list">
          <div v-for="(cat, ci) in cats" :key="cat.id" class="cat-block">
            <div class="cat-head">
              <input v-model="cat.name" class="input cat-name" :data-cat="cat.id" :placeholder="t('grid.categoryName')" />
              <ImportanceStepper v-model="cat.importance" compact :disabled="props.locked" />
              <span class="crit-pts cat-pts">{{ pts(props.info.catMax[cat.id] || 0) }}</span>
              <div v-if="!props.locked" class="row-actions">
                <button class="icon-btn" :disabled="ci === 0" :title="t('common.moveUp')" @click="moveCategory(ci, -1)"><Icon name="up" :size="16" /></button>
                <button class="icon-btn" :disabled="ci === cats.length - 1" :title="t('common.moveDown')" @click="moveCategory(ci, 1)"><Icon name="down" :size="16" /></button>
                <button class="icon-btn danger" :disabled="cats.length <= 1" :title="t('grid.deleteCategory')" @click="removeCategory(cat)"><Icon name="trash" :size="16" /></button>
              </div>
            </div>
            <div class="crit-list">
              <div v-for="(c, k) in critsOf(cat)" :key="c.id" class="crit-item">
                <input v-model="c.name" class="input crit-name" :data-crit="c.id" :placeholder="t('grid.criterionName')" />
                <select v-if="cats.length > 1 && !props.locked" class="input crit-cat" :value="c.categoryId" :title="t('grid.moveToCategory')" @change="setCategory(c, $event.target.value)">
                  <option v-for="x in cats" :key="x.id" :value="x.id">{{ x.name || t('common.untitled') }}</option>
                </select>
                <ImportanceStepper v-model="c.importance" compact :disabled="props.locked" />
                <span class="crit-pts">
                  <Icon v-if="props.info.flagged.has(c.id)" name="alert" :size="15" class="flag" />
                  {{ pts(criterionMax(props.grid, c.id, props.info)) }}
                </span>
                <div v-if="!props.locked" class="row-actions">
                  <button class="icon-btn" :disabled="k === 0" :title="t('common.moveUp')" @click="moveInCategory(c, -1)"><Icon name="up" :size="16" /></button>
                  <button class="icon-btn" :disabled="k === critsOf(cat).length - 1" :title="t('common.moveDown')" @click="moveInCategory(c, 1)"><Icon name="down" :size="16" /></button>
                  <button class="icon-btn danger" :title="t('grid.deleteCriterion')" @click="removeCriterion(props.grid.criteria.indexOf(c))"><Icon name="trash" :size="16" /></button>
                </div>
              </div>
            </div>
            <button v-if="!props.locked" class="btn small ghost add-crit" @click="addCriterion(cat)"><Icon name="plus" :size="15" /> {{ t('grid.addCriterion') }}</button>
          </div>
          <div v-if="!props.locked" class="add-inline">
            <button class="btn small" @click="addCategory"><Icon name="plus" :size="16" /> {{ t('grid.addCategory') }}</button>
          </div>
        </div>
        <div v-else class="crit-list">
          <div v-for="(c, i) in props.grid.criteria" :key="c.id" class="crit-item">
            <input v-model="c.name" class="input crit-name" :data-crit="c.id" :placeholder="t('grid.criterionName')" />
            <ImportanceStepper v-model="c.importance" compact :disabled="props.locked" />
            <span class="crit-pts">
              <Icon v-if="props.info.flagged.has(c.id)" name="alert" :size="15" class="flag" />
              {{ pts(criterionMax(props.grid, c.id, props.info)) }}
            </span>
            <div v-if="!props.locked" class="row-actions">
              <button class="icon-btn" :disabled="i === 0" :title="t('common.moveUp')" @click="moveCriterion(i, -1)"><Icon name="up" :size="16" /></button>
              <button class="icon-btn" :disabled="i === props.grid.criteria.length - 1" :title="t('common.moveDown')" @click="moveCriterion(i, 1)"><Icon name="down" :size="16" /></button>
              <button class="icon-btn danger" :title="t('grid.deleteCriterion')" @click="removeCriterion(i)"><Icon name="trash" :size="16" /></button>
            </div>
          </div>
        </div>
        <div v-if="!props.locked && !cats.length" class="add-inline">
          <button class="btn small" @click="addCriterion()"><Icon name="plus" :size="16" /> {{ t('grid.addCriterion') }}</button>
        </div>
      </section>
    </div>

    <section class="panel matrix-panel">
      <div class="panel-head">
        <div>
          <h3>{{ t('grid.cellsTitle') }}</h3>
          <p class="hint">{{ props.grid.cellOverride ? t('grid.cellsHintOverride') : t('grid.cellsHint') }}</p>
        </div>
      </div>
      <div v-if="!props.grid.levels.length || !props.grid.criteria.length" class="hint">{{ t('grid.cellsEmpty') }}</div>
      <div v-else class="matrix-scroll">
        <table class="medit">
          <thead>
            <tr v-if="headers.some((h) => h.name)">
              <th class="lh"></th>
              <th v-for="h in headers" :key="h.first" :colspan="h.span" class="grp-head">
                <template v-if="h.name">{{ h.name }}<span v-if="h.max !== null" class="grp-pts"> / {{ formatNumber(h.max, lang) }}</span></template>
              </th>
            </tr>
            <tr>
              <th class="lh"></th>
              <th v-for="c in props.grid.criteria" :key="c.id">
                {{ c.name || t('common.untitled') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in props.grid.levels" :key="l.id">
              <th class="lh"><span class="lvl">{{ l.level }}</span></th>
              <td v-for="c in props.grid.criteria" :key="c.id">
                <textarea
                  class="input"
                  rows="4"
                  :value="cellText(l.id, c.id)"
                  :placeholder="t('grid.descriptor')"
                  @input="setCellText(l.id, c.id, $event.target.value)"
                ></textarea>
                <div class="cell-foot">
                  <DescriptorPicker compact :level="l.level" @insert="(txt) => insertDescriptor(l.id, c.id, txt)" />
                  <span v-if="isTopLevel(props.grid, l.id) || !props.grid.cellOverride" class="top-pts" :title="props.grid.cellOverride ? t('grid.topLocked') : ''">
                    <Icon v-if="props.grid.cellOverride" name="lock" :size="13" /> {{ pts(cellPoints(props.grid, l.id, c.id, props.info)) }}
                  </span>
                  <WeightInput
                    v-else
                    :value="cellPoints(props.grid, l.id, c.id, props.info)"
                    :pinned="isCellPinned(props.grid, l.id, c.id)"
                    @set="(v) => setCellPoints(props.grid, l.id, c.id, v)"
                    @unpin="resetCellPoints(props.grid, l.id, c.id)"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.pal-editor {
  margin-top: 16px;
}
.two {
  display: grid;
  grid-template-columns: minmax(250px, 320px) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.two .panel + .panel {
  margin-top: 0;
}
.lvl-list,
.crit-list {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.lvl-item {
  display: flex;
  align-items: center;
  gap: 10px;
}
.lvl-steps {
  flex: 1;
  font-size: 13px;
  color: var(--ink-2);
}
.lvl-select {
  width: 84px;
  font-weight: 800;
  color: var(--accent-ink);
}
.crit-item {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.crit-name {
  flex: 1 1 120px;
  min-width: 0;
  font-weight: 700;
}
.crit-cat {
  flex: 0 1 118px;
  min-width: 0;
  font-size: 13.5px;
}
.crit-pts {
  min-width: 56px;
}
.cat-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.cat-block {
  padding: 10px 12px 12px;
  border: 1px solid var(--rule);
  border-left: 4px solid var(--accent);
  border-radius: var(--radius);
  background: var(--paper);
}
.cat-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.cat-name {
  flex: 1 1 180px;
  min-width: 0;
  font-weight: 800;
  font-size: 16px;
}
.cat-pts {
  min-width: 64px;
  color: var(--accent-ink);
}
.cat-block .crit-list {
  padding-left: 4px;
}
.add-crit {
  margin-top: 8px;
}
.crit-pts {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 3px;
  text-align: right;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.add-inline {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}
.matrix-panel {
  margin-top: 16px;
}
.matrix-scroll {
  overflow-x: auto;
}
.medit {
  width: 100%;
  min-width: 640px;
  border-collapse: collapse;
  table-layout: fixed;
}
.medit th,
.medit td {
  padding: 8px;
  border: 1px solid var(--rule);
  vertical-align: top;
  text-align: left;
}
.medit thead th {
  background: var(--paper);
  font-size: 14px;
}
.medit thead th.grp-head {
  text-align: center;
  background: var(--accent-soft);
  color: var(--accent-ink);
  font-weight: 800;
}
.grp-pts {
  font-weight: 600;
  color: var(--ink-2);
}
.lh {
  width: 70px;
  text-align: center !important;
  background: var(--accent-soft);
}
.lvl {
  font-size: 18px;
  font-weight: 800;
  color: var(--accent-ink);
}
.medit textarea {
  font-size: 13.5px;
  resize: vertical;
}
.cell-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  margin-top: 6px;
}
.cell-foot :deep(.weight input) {
  width: 38px;
}
.top-pts {
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: var(--ink-2);
}
.flag {
  color: #c77700;
}
@media (max-width: 1100px) {
  .two {
    grid-template-columns: minmax(0, 1fr);
  }
}
@container (max-width: 560px) {
  .crit-item {
    padding-bottom: 8px;
    border-bottom: 1px solid var(--rule);
  }
}
</style>
