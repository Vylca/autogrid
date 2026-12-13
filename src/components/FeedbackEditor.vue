<script setup>
// Points forts, À travailler, Conseils: one line each by default, more with "+".
// Enter adds a line, Backspace on an empty line removes it. While typing, the
// lines already written for the other students of the assessment are suggested.
import { nextTick, ref } from 'vue';
import { t } from '../lib/i18n.js';
import { FEEDBACK_KINDS } from '../lib/feedback.js';
import Icon from './Icon.vue';

const props = defineProps({
  result: Object,
  // Returns the result, creating it if needed.
  ensure: Function,
  // { strengths: [text], toWork: [text], advice: [text] }
  suggestions: { type: Object, default: () => ({}) },
  compact: Boolean,
});

const root = ref(null);
const ICONS = { check: 'check', alert: 'alert', arrow: 'right' };
// Suggestion menu of the focused line: { k, i, list, active }.
const menu = ref(null);

function items(k) {
  const list = props.result?.feedback?.[k];
  return Array.isArray(list) && list.length ? list : [''];
}

function listFor(k) {
  const r = props.ensure();
  if (!r.feedback) r.feedback = { strengths: [], toWork: [], advice: [] };
  if (!Array.isArray(r.feedback[k])) r.feedback[k] = [];
  if (!r.feedback[k].length) r.feedback[k].push('');
  return r.feedback[k];
}

function norm(x) {
  return String(x || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();
}

function openMenu(k, i) {
  const typed = norm(items(k)[i]);
  const taken = new Set(items(k).map(norm));
  const list = (props.suggestions[k] || []).filter((s) => !taken.has(norm(s)) && (!typed || norm(s).includes(typed))).slice(0, 6);
  menu.value = list.length ? { k, i, list, active: -1 } : null;
}

function closeMenu() {
  menu.value = null;
}

function setItem(k, i, v) {
  const list = listFor(k);
  while (list.length <= i) list.push('');
  list[i] = v.replace(/\s*\n\s*/g, ' ');
  openMenu(k, i);
}

function pick(k, i, text) {
  const list = listFor(k);
  list[i] = text;
  closeMenu();
  focusItem(k, i);
}

async function focusItem(k, i) {
  await nextTick();
  root.value?.querySelector(`[data-fb="${k}-${i}"]`)?.focus();
}

function addItem(k, after = null) {
  const list = listFor(k);
  const at = after === null ? list.length : after + 1;
  list.splice(at, 0, '');
  closeMenu();
  focusItem(k, at);
}

function removeItem(k, i) {
  const list = listFor(k);
  list.splice(i, 1);
  closeMenu();
  focusItem(k, Math.max(0, i - 1));
}

function onKey(e, k, i) {
  const m = menu.value && menu.value.k === k && menu.value.i === i ? menu.value : null;
  if (m && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    e.preventDefault();
    const n = m.list.length;
    m.active = e.key === 'ArrowDown' ? (m.active + 1) % n : (m.active - 1 + n) % n;
  } else if (m && e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    closeMenu();
  } else if (e.key === 'Enter' || (m && e.key === 'Tab' && m.active >= 0)) {
    e.preventDefault();
    if (m && m.active >= 0) pick(k, i, m.list[m.active]);
    else if (e.key === 'Enter') addItem(k, i);
  } else if (e.key === 'Backspace' && !e.target.value && items(k).length > 1) {
    e.preventDefault();
    removeItem(k, i);
  }
}

function onBlur(k, i) {
  // Let a click in the menu land first.
  setTimeout(() => {
    if (menu.value && menu.value.k === k && menu.value.i === i) closeMenu();
  }, 120);
}
</script>

<template>
  <div ref="root" class="fb" :class="{ compact: props.compact }" @click.stop>
    <section v-for="k in FEEDBACK_KINDS" :key="k.key" class="fb-col" :style="{ '--fc': k.color }">
      <header class="fb-head">
        <span class="fb-ic"><Icon :name="ICONS[k.icon]" :size="14" /></span>
        <span class="fb-title">{{ t('feedback.' + k.key) }}</span>
        <button type="button" class="fb-add" :title="t('feedback.add')" @click="addItem(k.key)"><Icon name="plus" :size="15" /></button>
      </header>
      <div v-for="(text, i) in items(k.key)" :key="i" class="fb-line">
        <textarea
          class="input fb-input"
          rows="1"
          spellcheck="false"
          :data-fb="`${k.key}-${i}`"
          :value="text"
          :placeholder="i === 0 ? t('feedback.placeholder.' + k.key) : ''"
          @input="setItem(k.key, i, $event.target.value)"
          @focus="openMenu(k.key, i)"
          @blur="onBlur(k.key, i)"
          @keydown="onKey($event, k.key, i)"
        ></textarea>
        <button v-if="items(k.key).length > 1 || text" type="button" class="fb-del" tabindex="-1" :title="t('common.delete')" @click="removeItem(k.key, i)"><Icon name="x" :size="13" /></button>
        <ul v-if="menu && menu.k === k.key && menu.i === i" class="fb-menu">
          <li class="fb-menu-title">{{ t('feedback.suggestions') }}</li>
          <li v-for="(s, j) in menu.list" :key="s" class="fb-opt" :class="{ on: j === menu.active }" @mousedown.prevent="pick(k.key, i, s)" @mouseenter="menu.active = j">{{ s }}</li>
        </ul>
      </div>
    </section>
  </div>
</template>

<style scoped>
.fb {
  display: grid;
  /* Three columns when there is room, one under the other otherwise. */
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}
.fb.compact {
  grid-template-columns: 1fr;
  gap: 8px;
}
.fb-col {
  padding: 8px 10px 10px;
  border: 1px solid color-mix(in srgb, var(--fc) 30%, var(--rule));
  border-top: 4px solid var(--fc);
  border-radius: var(--radius);
  background: color-mix(in srgb, var(--fc) 5%, var(--surface));
}
.fb-head {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 6px;
}
.fb-ic {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--fc);
  color: #fff;
}
.fb-title {
  flex: 1;
  font-size: 14px;
  font-weight: 800;
  color: color-mix(in srgb, var(--fc) 75%, black);
}
.fb-add {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid color-mix(in srgb, var(--fc) 40%, var(--rule));
  border-radius: 6px;
  background: var(--surface);
  color: color-mix(in srgb, var(--fc) 75%, black);
  cursor: pointer;
}
.fb-add:hover {
  background: color-mix(in srgb, var(--fc) 14%, var(--surface));
}
.fb-line {
  position: relative;
  display: flex;
  align-items: flex-start;
}
.fb-line + .fb-line {
  margin-top: 5px;
}
.fb-input {
  flex: 1;
  min-width: 0;
  min-height: 34px;
  padding: 6px 28px 6px 10px;
  font: inherit;
  font-size: 14px;
  line-height: 1.4;
  resize: none;
  overflow: hidden;
  field-sizing: content;
}
.fb-del {
  position: absolute;
  top: 5px;
  right: 4px;
  display: inline-flex;
  padding: 4px;
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--ink-3);
  cursor: pointer;
  opacity: 0;
}
.fb-line:hover .fb-del,
.fb-input:focus + .fb-del {
  opacity: 1;
}
.fb-del:hover {
  background: var(--paper);
  color: var(--danger);
}
.fb-menu {
  position: absolute;
  top: calc(100% + 3px);
  right: 0;
  left: 0;
  z-index: 30;
  margin: 0;
  padding: 4px;
  list-style: none;
  border: 1px solid var(--rule);
  border-radius: var(--radius);
  background: var(--surface);
  box-shadow: 0 8px 24px rgb(15 23 42 / 0.16);
}
.fb-menu-title {
  padding: 3px 8px 4px;
  font-size: 11px;
  font-weight: 700;
  color: var(--ink-3);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.fb-opt {
  padding: 6px 8px;
  border-radius: 5px;
  font-size: 13.5px;
  line-height: 1.35;
  cursor: pointer;
}
.fb-opt.on {
  background: color-mix(in srgb, var(--fc) 14%, var(--surface));
}
</style>
