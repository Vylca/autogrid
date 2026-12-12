<script setup>
// Filter button with a list of choices to tick. v-model: the values ticked.
import { onBeforeUnmount, ref } from 'vue';
import { t } from '../lib/i18n.js';
import Icon from './Icon.vue';

const props = defineProps({
  label: String,
  // [{ value, label, color?, icon? }]
  options: { type: Array, default: () => [] },
  modelValue: { type: Array, default: () => [] },
});
const emit = defineEmits(['update:modelValue']);
const open = ref(false);
const root = ref(null);

function toggle(v) {
  const list = props.modelValue.includes(v) ? props.modelValue.filter((x) => x !== v) : [...props.modelValue, v];
  emit('update:modelValue', list);
}

function onDoc(e) {
  if (root.value && !root.value.contains(e.target)) open.value = false;
}
function setOpen(v) {
  open.value = v;
  if (v) document.addEventListener('mousedown', onDoc);
  else document.removeEventListener('mousedown', onDoc);
}
onBeforeUnmount(() => document.removeEventListener('mousedown', onDoc));
</script>

<template>
  <div ref="root" class="fmenu">
    <button type="button" class="fbtn" :class="{ on: props.modelValue.length, open }" :disabled="!props.options.length" @click="setOpen(!open)">
      {{ props.label }}
      <span v-if="props.modelValue.length" class="fcount">{{ props.modelValue.length }}</span>
      <Icon name="down" :size="14" />
    </button>
    <div v-if="open" class="fpop" @keydown.esc="setOpen(false)">
      <label v-for="o in props.options" :key="o.value" class="fopt">
        <input type="checkbox" :checked="props.modelValue.includes(o.value)" @change="toggle(o.value)" />
        <span v-if="o.color" class="fdot" :style="{ background: o.color }"></span>
        <Icon v-if="o.icon" :name="o.icon" :size="15" :style="{ color: o.color }" />
        <span class="flabel">{{ o.label }}</span>
      </label>
      <button v-if="props.modelValue.length" type="button" class="fclear" @click="emit('update:modelValue', [])">{{ t('filters.clearOne') }}</button>
    </div>
  </div>
</template>

<style scoped>
.fmenu {
  position: relative;
}
.fbtn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 10px 0 12px;
  border: 1px solid var(--rule-strong);
  border-radius: 999px;
  background: var(--surface);
  color: var(--ink-2);
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}
.fbtn:hover,
.fbtn.open {
  border-color: var(--accent);
}
.fbtn.on {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-ink);
}
.fbtn:disabled {
  opacity: 0.45;
  cursor: default;
}
.fcount {
  min-width: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--accent);
  color: #fff;
  font-size: 12px;
  line-height: 20px;
  text-align: center;
}
.fpop {
  position: absolute;
  z-index: 30;
  top: calc(100% + 6px);
  left: 0;
  min-width: 220px;
  max-height: 340px;
  overflow: auto;
  padding: 6px;
  border: 1px solid var(--rule-strong);
  border-radius: var(--radius);
  background: var(--surface);
  box-shadow: 0 10px 28px rgba(20, 30, 60, 0.16);
}
.fopt {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
}
.fopt:hover {
  background: var(--paper);
}
.fdot {
  width: 12px;
  height: 12px;
  flex: none;
  border-radius: 50%;
}
.flabel {
  white-space: nowrap;
}
.fclear {
  width: 100%;
  margin-top: 4px;
  padding: 6px;
  border: 0;
  border-top: 1px solid var(--rule);
  background: none;
  color: var(--accent-ink);
  font-weight: 700;
  cursor: pointer;
}
</style>
