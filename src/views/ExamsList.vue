<script setup>
import { computed, ref } from 'vue';
import { store, navigate, findClass, findGrid, toast } from '../lib/store.js';
import { t, lang, formatDate } from '../lib/i18n.js';
import { newExam, acqLevel } from '../lib/model.js';
import { formatNumber, markLevel } from '../lib/scoring.js';
import { scaleInfo } from '../lib/bareme.js';
import {
  GROUP_BY,
  LEVELS,
  STATUSES,
  groupExams,
  examThemes,
  allThemes,
  classLevel,
  classColor,
  examProgress,
  termOf,
  emptyFilters,
  filterExams,
  activeFilterCount,
} from '../lib/organize.js';
import { ACTIVITIES, examActivities } from '../lib/activities.js';
import ActivityBadges from '../components/ActivityBadges.vue';
import FilterMenu from '../components/FilterMenu.vue';
import ExamsTable from './ExamsTable.vue';
import Icon from '../components/Icon.vue';
import Modal from '../components/Modal.vue';
import PronoteToggle from '../components/PronoteToggle.vue';

const STATUS_COLORS = { todo: '#8a93a6', progress: '#d97706', done: '#16a34a' };

// Saved settings of the list: filters, view, folded sections.
const settings = store.data.settings;
if (!settings.examFilters) settings.examFilters = emptyFilters();
if (!settings.examsCollapsed) settings.examsCollapsed = {};
const filters = settings.examFilters;
const search = ref('');

const allExams = computed(() =>
  [...store.data.exams].sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt.localeCompare(a.createdAt)),
);
const canCreate = computed(() => store.data.grids.length > 0 && store.data.classes.length > 0);
const sortedClasses = computed(() => [...store.data.classes].sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true })));

// Progress of each assessment, computed once per change.
const progressMap = computed(() => {
  const out = {};
  for (const e of store.data.exams) out[e.id] = examProgress(e, findClass(e.classId), scaleInfo(e.grid).target);
  return out;
});
const progress = (e) => progressMap.value[e.id] || { total: 0, done: 0, left: 0, avg: null, target: 20, status: '' };

const ctx = computed(() => ({ classes: store.data.classes, grids: store.data.grids, progress }));
const exams = computed(() => filterExams(allExams.value, { ...filters, search: search.value }, ctx.value));
const hidden = computed(() => allExams.value.filter((e) => filters.archived || !e.archived).length - exams.value.length);
const filterCount = computed(() => activeFilterCount({ ...filters, search: search.value }));
const archivedCount = computed(() => store.data.exams.filter((e) => e.archived).length);

function clearFilters() {
  Object.assign(filters, emptyFilters());
  search.value = '';
}

// Choices of the filters.
const classOptions = computed(() => sortedClasses.value.map((c) => ({ value: c.id, label: c.name, color: classColor(c) })));
const levelOptions = computed(() => {
  const used = new Set(store.data.classes.map(classLevel).filter(Boolean));
  return LEVELS.filter((l) => used.has(l)).map((l) => ({ value: l, label: l }));
});
const activityOptions = computed(() => ACTIVITIES.map((a) => ({ value: a.key, label: `${t('actCode.' + a.key)} · ${t('act.' + a.key)}`, color: a.color, icon: a.icon })));
const themeOptions = computed(() => allThemes(store.data.grids).map((th) => ({ value: th, label: th })));
const statusOptions = computed(() => STATUSES.map((s) => ({ value: s, label: t('examStatus.' + s), color: STATUS_COLORS[s] })));

// View: list of sections, or tasks × classes table.
const view = computed({
  get: () => (settings.examsView === 'table' ? 'table' : 'list'),
  set: (v) => (settings.examsView = v),
});
const groupBy = computed({
  get: () => (GROUP_BY.includes(settings.examsGroupBy) ? settings.examsGroupBy : 'date'),
  set: (v) => (settings.examsGroupBy = v),
});
const groups = computed(() =>
  groupExams(exams.value, groupBy.value, {
    classes: store.data.classes,
    grids: store.data.grids,
    labels: {
      noClass: t('exams.noClass'),
      noLevel: t('exams.noLevel'),
      noTheme: t('exams.noTheme'),
      noDate: t('exams.noDate'),
      untitled: t('common.untitled'),
      term: (x) => t('exams.termLabel', { term: x.term, years: `${x.start}-${x.start + 1}` }),
    },
  }),
);
const tableClasses = computed(() =>
  sortedClasses.value.filter((c) => (!filters.classes.length || filters.classes.includes(c.id)) && (!filters.levels.length || filters.levels.includes(classLevel(c)))),
);

// Folded sections. Past terms are folded until opened.
const currentTerm = termOf(new Date().toISOString().slice(0, 10))?.key;
function foldKey(g) {
  return `${groupBy.value}:${g.key}`;
}
function isFolded(g) {
  const v = settings.examsCollapsed[foldKey(g)];
  if (v !== undefined) return v;
  return groupBy.value === 'term' && g.key.startsWith('term:') && g.key !== `term:${currentTerm}`;
}
function toggleFold(g) {
  settings.examsCollapsed[foldKey(g)] = !isFolded(g);
}

// Colour of a section: its class.
function groupColor(g) {
  if (groupBy.value === 'class' && !g.none) return classColor(findClass(g.key));
  return '';
}

// Average of a section, out of 20.
function groupAverage(g) {
  const list = g.exams.map(progress).filter((p) => p.avg !== null && p.target > 0);
  if (!list.length) return null;
  return list.reduce((a, p) => a + (p.avg / p.target) * 20, 0) / list.length;
}

function avgColor(e) {
  const p = progress(e);
  return acqLevel(markLevel(p.avg, p.target))?.color || 'transparent';
}

const themesOf = (exam) => examThemes(exam, store.data.grids);
const activitiesOf = (exam) => examActivities(exam, store.data.grids);

function toggleArchive(exam) {
  exam.archived = !exam.archived;
  if (!exam.archived) delete exam.archived;
}

function archiveGroup(g) {
  const list = g.exams.filter((e) => !e.archived);
  if (!list.length || !window.confirm(t('exams.confirmArchiveGroup', { n: list.length }))) return;
  for (const e of list) e.archived = true;
}

// New assessment: one or several classes.
const showNew = ref(false);
const form = ref({ name: '', date: '', classIds: [], gridId: '' });

function openNew(prefill = {}) {
  const grid = prefill.gridId ? findGrid(prefill.gridId) : null;
  form.value = {
    name: grid ? grid.name : '',
    date: new Date().toISOString().slice(0, 10),
    classIds: prefill.classId ? [prefill.classId] : filters.classes.length ? [...filters.classes] : store.data.classes[0] ? [sortedClasses.value[0].id] : [],
    gridId: prefill.gridId || store.data.grids[0]?.id || '',
  };
  showNew.value = true;
}

function toggleFormClass(id) {
  const list = form.value.classIds;
  form.value.classIds = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

// Several classes: the name of the class is added at the end.
const plannedNames = computed(() => {
  const name = form.value.name.trim();
  const chosen = sortedClasses.value.filter((c) => form.value.classIds.includes(c.id));
  if (chosen.length <= 1) return chosen.map((c) => ({ cls: c, name }));
  return chosen.map((c) => ({ cls: c, name: `${name} ${c.name}` }));
});
const formValid = computed(() => form.value.name.trim() && form.value.classIds.length && form.value.gridId);

function create() {
  if (!formValid.value) return;
  const grid = findGrid(form.value.gridId);
  const created = plannedNames.value.map(({ cls, name }) => {
    const exam = newExam({ name, date: form.value.date, classId: cls.id, grid });
    store.data.exams.push(exam);
    return exam;
  });
  showNew.value = false;
  if (created.length === 1) navigate('exam', created[0].id, { tab: 'grading' });
  else toast(t('exams.createdMany', { n: created.length }));
}

function open(exam) {
  navigate('exam', exam.id, { tab: 'grading' });
}
</script>

<template>
  <div class="page exams-page">
    <div class="page-head">
      <div>
        <h1>{{ t('exams.title') }}</h1>
        <p class="sub">{{ t('exams.subtitle') }}</p>
      </div>
      <button class="btn primary" :disabled="!canCreate" @click="openNew()"><Icon name="plus" /> {{ t('exams.new') }}</button>
    </div>

    <div v-if="!canCreate" class="empty">
      <h2>{{ t('exams.setupTitle') }}</h2>
      <p>{{ t('exams.setupText') }}</p>
      <div class="actions">
        <button class="btn" :class="{ primary: !store.data.grids.length }" @click="navigate('grids')">
          <Icon :name="store.data.grids.length ? 'check' : 'grid'" /> {{ t('exams.setupGrid') }}
        </button>
        <button class="btn" :class="{ primary: store.data.grids.length && !store.data.classes.length }" @click="navigate('classes')">
          <Icon :name="store.data.classes.length ? 'check' : 'users'" /> {{ t('exams.setupClass') }}
        </button>
      </div>
    </div>

    <div v-else-if="!allExams.length" class="empty">
      <h2>{{ t('exams.emptyTitle') }}</h2>
      <p>{{ t('exams.emptyText') }}</p>
      <div class="actions">
        <button class="btn primary" @click="openNew()"><Icon name="plus" /> {{ t('exams.new') }}</button>
      </div>
    </div>

    <template v-else>
      <div class="toolbar">
        <label class="search">
          <Icon name="search" :size="17" />
          <input v-model="search" type="search" :placeholder="t('filters.search')" />
        </label>
        <div class="segmented view-switch">
          <button :class="{ on: view === 'list' }" @click="view = 'list'"><Icon name="list" :size="16" /> {{ t('exams.view.list') }}</button>
          <button :class="{ on: view === 'table' }" @click="view = 'table'"><Icon name="table" :size="16" /> {{ t('exams.view.table') }}</button>
        </div>
      </div>

      <div class="filters">
        <Icon name="filter" :size="16" class="filters-ic" />
        <FilterMenu v-model="filters.classes" :label="t('filters.class')" :options="classOptions" />
        <FilterMenu v-model="filters.levels" :label="t('filters.level')" :options="levelOptions" />
        <FilterMenu v-model="filters.activities" :label="t('filters.activity')" :options="activityOptions" />
        <FilterMenu v-model="filters.themes" :label="t('filters.theme')" :options="themeOptions" />
        <FilterMenu v-model="filters.statuses" :label="t('filters.status')" :options="statusOptions" />
        <button type="button" class="fbtn-arch" :class="{ on: filters.archived }" :disabled="!archivedCount" @click="filters.archived = !filters.archived">
          <Icon name="archive" :size="15" /> {{ t('filters.archived') }}
          <span v-if="archivedCount" class="arch-n">{{ archivedCount }}</span>
        </button>
        <button v-if="filterCount" type="button" class="clear" @click="clearFilters"><Icon name="x" :size="14" /> {{ t('filters.clear') }}</button>
      </div>

      <div v-if="view === 'list'" class="organize">
        <span class="org-label">{{ t('exams.groupBy') }}</span>
        <div class="segmented">
          <button v-for="b in GROUP_BY" :key="b" :class="{ on: groupBy === b }" @click="groupBy = b">{{ t('exams.by.' + b) }}</button>
        </div>
      </div>

      <p v-if="hidden > 0" class="hidden-line">
        {{ t('filters.hidden', { n: hidden }) }}
        <button class="link" @click="clearFilters">{{ t('filters.clear') }}</button>
      </p>

      <div v-if="!exams.length" class="empty small">
        <p>{{ t('filters.noResult') }}</p>
      </div>

      <ExamsTable v-else-if="view === 'table'" :exams="exams" :classes="tableClasses" :grids="store.data.grids" :progress="progress" @open="open" @create="openNew" />

      <template v-else>
        <section v-for="g in groups" :key="g.key" class="exam-group" :style="groupColor(g) ? { '--gc': groupColor(g) } : null">
          <header v-if="groupBy !== 'date'" class="group-head" :class="{ none: g.none, colored: !!groupColor(g) }">
            <button type="button" class="fold" :aria-expanded="!isFolded(g)" @click="toggleFold(g)">
              <Icon :name="isFolded(g) ? 'right' : 'down'" :size="18" />
              <span v-if="groupColor(g)" class="gdot"></span>
              <Icon v-else-if="groupBy === 'theme' && !g.none" name="tag" :size="17" />
              <Icon v-else-if="groupBy === 'term' && !g.none" name="calendar" :size="17" />
              <span class="glabel">{{ g.label }}</span>
              <span class="hint">{{ t('exams.count', { n: g.exams.length }) }}</span>
            </button>
            <span v-if="groupAverage(g) !== null" class="gavg">{{ t('exams.groupAverage', { v: formatNumber(groupAverage(g), lang, 1) }) }}</span>
            <button v-if="groupBy === 'class' && !g.none" type="button" class="btn small ghost" :title="t('exams.newForClass', { name: g.label })" @click="openNew({ classId: g.key })">
              <Icon name="plus" :size="15" /> {{ t('exams.newShort') }}
            </button>
            <button v-if="groupBy === 'term' && !g.none && g.key !== `term:${currentTerm}` && g.exams.some((e) => !e.archived)" type="button" class="btn small ghost" @click="archiveGroup(g)">
              <Icon name="archive" :size="15" /> {{ t('exams.archiveGroup') }}
            </button>
          </header>
          <div v-if="groupBy === 'date' || !isFolded(g)" class="cards">
            <div
              v-for="exam in g.exams"
              :key="exam.id"
              class="ecard"
              :class="{ archived: exam.archived }"
              :style="{ '--cc': classColor(findClass(exam.classId)), '--ac': activitiesOf(exam)[0]?.color || 'transparent', '--sc': STATUS_COLORS[progress(exam).status] || '#8a93a6' }"
              role="button"
              tabindex="0"
              @click="open(exam)"
              @keydown.enter="open(exam)"
            >
              <div class="ec-main">
                <div class="ec-title">
                  <span class="ec-name">{{ exam.name || t('common.untitled') }}</span>
                  <span v-if="progress(exam).status" class="st-chip">
                    {{ progress(exam).status === 'progress' ? `${t('examStatus.progress')} · ${t('examStatus.left', { n: progress(exam).left })}` : t('examStatus.' + progress(exam).status) }}
                  </span>
                  <span v-if="exam.archived" class="arch-chip"><Icon name="archive" :size="12" /> {{ t('exams.archived') }}</span>
                </div>
                <div class="ec-meta">
                  <span class="class-chip">{{ findClass(exam.classId)?.name || t('exams.noClass') }}</span>
                  <span class="ec-date"><Icon name="calendar" :size="14" /> {{ formatDate(exam.date) }}</span>
                  <span class="ec-grid"><Icon name="grid" :size="14" /> {{ exam.grid.name || t('common.untitled') }}</span>
                </div>
                <div v-if="activitiesOf(exam).length || themesOf(exam).length" class="ec-tags">
                  <ActivityBadges :list="activitiesOf(exam)" names small />
                  <span v-for="th in themesOf(exam)" :key="th" class="tag theme"><Icon name="tag" :size="12" /> {{ th }}</span>
                </div>
              </div>
              <div class="ec-progress">
                <div class="bar"><span :style="{ width: (progress(exam).total ? (100 * progress(exam).done) / progress(exam).total : 0) + '%' }"></span></div>
                <span class="hint">{{ t('exams.graded', { n: progress(exam).done, total: progress(exam).total }) }}</span>
              </div>
              <div class="ec-avg">
                <template v-if="progress(exam).avg !== null">
                  <span class="avg-dot" :style="{ background: avgColor(exam) }"></span>
                  <strong>{{ formatNumber(progress(exam).avg, lang, 1) }}</strong>
                  <span class="hint out">/ {{ formatNumber(progress(exam).target, lang) }}</span>
                </template>
              </div>
              <PronoteToggle :exam="exam" small />
              <button type="button" class="icon-btn arch-btn" :title="exam.archived ? t('exams.unarchive') : t('exams.archive')" @click.stop="toggleArchive(exam)">
                <Icon name="archive" :size="17" />
              </button>
              <Icon name="right" class="chev" />
            </div>
          </div>
        </section>
      </template>
    </template>

    <Modal v-if="showNew" :title="t('exams.new')" @close="showNew = false">
      <label class="field">
        <span>{{ t('exams.name') }}</span>
        <input v-model="form.name" class="input" :placeholder="t('exams.namePlaceholder')" autofocus @keydown.enter="create" />
      </label>
      <div class="field">
        <span>{{ t('exams.classes') }}</span>
        <div class="class-pick">
          <button
            v-for="c in sortedClasses"
            :key="c.id"
            type="button"
            class="cpick"
            :class="{ on: form.classIds.includes(c.id) }"
            :style="{ '--cc': classColor(c) }"
            @click="toggleFormClass(c.id)"
          >
            <Icon v-if="form.classIds.includes(c.id)" name="check" :size="14" />
            {{ c.name }} <small>({{ c.students.length }})</small>
          </button>
        </div>
        <span class="hint">{{ plannedNames.length > 1 ? t('exams.willCreate', { list: plannedNames.map((p) => p.name).join(', ') }) : t('exams.multiHint') }}</span>
      </div>
      <div class="form-grid">
        <label class="field">
          <span>{{ t('exams.grid') }}</span>
          <select v-model="form.gridId" class="input">
            <option v-for="g in store.data.grids" :key="g.id" :value="g.id">{{ g.name || t('common.untitled') }}</option>
          </select>
        </label>
        <label class="field">
          <span>{{ t('exams.date') }}</span>
          <input v-model="form.date" type="date" class="input" />
        </label>
      </div>
      <p class="hint">{{ t('exams.gridCopyHint') }}</p>
      <template #footer>
        <button class="btn" @click="showNew = false">{{ t('common.cancel') }}</button>
        <button class="btn primary" :disabled="!formValid" @click="create">
          {{ plannedNames.length > 1 ? t('exams.createMany', { n: plannedNames.length }) : t('exams.create') }}
        </button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.exams-page {
  max-width: 1280px;
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
  margin-bottom: 10px;
}
.search {
  display: flex;
  flex: 1 1 320px;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--rule-strong);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--ink-3);
}
.search:focus-within {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-soft);
}
.search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: none;
  background: none;
  color: var(--ink);
  font: inherit;
  font-size: 15px;
}
.view-switch button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
}
.filters-ic {
  color: var(--ink-3);
}
.fbtn-arch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 12px;
  border: 1px solid var(--rule-strong);
  border-radius: 999px;
  background: var(--surface);
  color: var(--ink-2);
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}
.fbtn-arch.on {
  border-color: var(--ink-2);
  background: var(--ink-2);
  color: #fff;
}
.fbtn-arch:disabled {
  opacity: 0.45;
  cursor: default;
}
.arch-n {
  font-size: 12px;
  opacity: 0.8;
}
.clear {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  background: none;
  color: var(--accent-ink);
  font-weight: 700;
  cursor: pointer;
}
.organize {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-bottom: 18px;
}
.org-label {
  font-size: 14px;
  font-weight: 700;
  color: var(--ink-2);
}
.hidden-line {
  margin: -6px 0 14px;
  font-size: 14px;
  color: var(--ink-2);
}
.link {
  margin-left: 6px;
  border: 0;
  background: none;
  color: var(--accent-ink);
  font-weight: 700;
  cursor: pointer;
}
.empty.small {
  padding: 28px;
}
.exam-group + .exam-group {
  margin-top: 22px;
}
.group-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  margin: 0 0 10px;
  padding: 8px 12px 8px 6px;
  border-radius: var(--radius);
  background: var(--paper);
}
.group-head.colored {
  background: color-mix(in srgb, var(--gc) 12%, var(--surface));
  box-shadow: inset 4px 0 0 var(--gc);
}
.fold {
  display: inline-flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 0;
  border: 0;
  background: none;
  color: var(--ink);
  font-size: 19px;
  font-weight: 800;
  text-align: left;
  cursor: pointer;
}
.group-head.colored .glabel {
  color: color-mix(in srgb, var(--gc) 80%, black);
}
.group-head.none .fold {
  color: var(--ink-2);
}
.fold .hint {
  font-size: 14px;
  font-weight: 600;
}
.gdot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--gc);
}
.gavg {
  font-size: 14px;
  font-weight: 700;
  color: var(--ink-2);
}
.cards {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ecard {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 14px 12px 18px;
  border: 1px solid var(--rule);
  border-left: 6px solid var(--cc);
  border-radius: var(--radius);
  background: linear-gradient(90deg, color-mix(in srgb, var(--ac) 7%, var(--surface)), var(--surface) 60%);
  cursor: pointer;
  transition: box-shadow 0.15s ease, border-color 0.15s ease;
}
.ecard:hover,
.ecard:focus-visible {
  border-color: color-mix(in srgb, var(--cc) 45%, var(--rule));
  box-shadow: 0 3px 14px rgba(20, 30, 60, 0.08);
  outline: none;
}
.ecard.archived {
  opacity: 0.6;
}
.ec-main {
  flex: 1;
  min-width: 0;
}
.ec-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
}
.ec-name {
  font-size: 17px;
  font-weight: 800;
}
.st-chip {
  padding: 1px 9px;
  border: 1.5px solid var(--sc);
  border-radius: 999px;
  background: color-mix(in srgb, var(--sc) 14%, var(--surface));
  color: color-mix(in srgb, var(--sc) 70%, black);
  font-size: 12.5px;
  font-weight: 800;
}
.arch-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--ink-2);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}
.ec-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 14px;
  margin-top: 5px;
  font-size: 14px;
  color: var(--ink-2);
}
.ec-meta span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.class-chip {
  padding: 1px 10px;
  border-radius: 999px;
  background: var(--cc);
  color: #fff;
  font-weight: 800;
}
.ec-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 7px;
}
.tag.theme {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border-color: var(--accent-soft);
  background: var(--accent-soft);
  color: var(--accent-ink);
}
.ec-progress {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  width: 140px;
}
.bar {
  width: 100%;
  height: 7px;
  border-radius: 999px;
  background: var(--rule);
  overflow: hidden;
}
.bar span {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--sc);
}
.ec-avg {
  display: flex;
  align-items: baseline;
  justify-content: flex-end;
  gap: 4px;
  width: 104px;
  font-size: 18px;
  font-variant-numeric: tabular-nums;
}
.avg-dot {
  align-self: center;
  width: 11px;
  height: 11px;
  margin-right: 3px;
  border-radius: 50%;
}
.arch-btn {
  color: var(--ink-3);
  opacity: 0;
  transition: opacity 0.15s ease;
}
.ecard:hover .arch-btn,
.ecard:focus-within .arch-btn,
.ecard.archived .arch-btn {
  opacity: 1;
}
.chev {
  color: var(--ink-3);
}
.class-pick {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.cpick {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  border: 2px solid color-mix(in srgb, var(--cc) 45%, var(--rule));
  border-radius: 999px;
  background: var(--surface);
  color: color-mix(in srgb, var(--cc) 80%, black);
  font-weight: 800;
  cursor: pointer;
}
.cpick small {
  font-weight: 600;
  opacity: 0.75;
}
.cpick.on {
  border-color: var(--cc);
  background: var(--cc);
  color: #fff;
}
@media (max-width: 900px) {
  .ecard {
    flex-wrap: wrap;
  }
  .ec-main {
    flex-basis: 100%;
  }
  .ec-progress {
    flex: 1;
    align-items: flex-start;
  }
}
</style>
