<script setup>
// Coloured badges of the language activities (CO, CE, EO, EOI, EE, médiation).
import { t } from '../lib/i18n.js';
import Icon from './Icon.vue';

const props = defineProps({
  // [{ key, color }]
  list: { type: Array, default: () => [] },
  // Full names next to the codes.
  names: Boolean,
  small: Boolean,
});
</script>

<template>
  <span v-if="props.list.length" class="acts" :class="{ small: props.small }">
    <span v-for="a in props.list" :key="a.key" class="act" :style="{ '--ac': a.color }" :title="t('act.' + a.key)">
      <Icon v-if="a.icon" :name="a.icon" :size="props.small ? 13 : 15" class="act-ic" />
      <b>{{ t('actCode.' + a.key) }}</b>
      <span v-if="props.names" class="act-name">{{ t('act.' + a.key) }}</span>
    </span>
  </span>
</template>

<style scoped>
.acts {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
}
.act {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 9px;
  border: 1.5px solid var(--ac);
  border-radius: 999px;
  background: color-mix(in srgb, var(--ac) 12%, var(--surface));
  color: color-mix(in srgb, var(--ac) 85%, black);
  font-size: 13px;
  line-height: 1.5;
}
.act-ic {
  flex: none;
  margin-left: -2px;
}
.act b {
  font-weight: 800;
  letter-spacing: 0.02em;
}
.act-name {
  font-weight: 600;
}
.small .act {
  padding: 0 7px;
  font-size: 12px;
}
</style>
