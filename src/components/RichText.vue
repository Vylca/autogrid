<script setup>
// Formatted text field: bold, italic, underline, lists, and coloured highlights
// with their meaning (student's production). Stores a small HTML subset.
import { onBeforeUnmount, watch } from 'vue';
import { useEditor, EditorContent } from '@tiptap/vue-3';
import { Mark, mergeAttributes } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import { t } from '../lib/i18n.js';
import { HIGHLIGHTS, toHtml } from '../lib/richtext.js';
import Icon from './Icon.vue';

const props = defineProps({
  modelValue: { type: String, default: '' },
  // Highlight kinds offered (keys of HIGHLIGHTS). Empty: no highlight buttons.
  highlights: { type: Array, default: () => [] },
  placeholder: { type: String, default: '' },
  compact: Boolean,
  minHeight: { type: Number, default: 70 },
});
const emit = defineEmits(['update:modelValue']);

// Coloured highlight with its kind: <mark data-hl="grammar">.
const Highlight = Mark.create({
  name: 'hl',
  addAttributes() {
    return {
      kind: {
        default: 'spelling',
        parseHTML: (el) => el.getAttribute('data-hl'),
        renderHTML: (attrs) => ({ 'data-hl': attrs.kind }),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'mark[data-hl]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['mark', mergeAttributes(HTMLAttributes), 0];
  },
  addKeyboardShortcuts() {
    // Alt+1 to Alt+4: the highlights, in the order of the toolbar.
    const out = {};
    HIGHLIGHTS.forEach((h, i) => {
      out[`Alt-${i + 1}`] = () => (props.highlights.includes(h.key) ? toggleHighlight(h.key) : false);
    });
    return out;
  },
});

function current() {
  const html = editor.value?.getHTML() || '';
  return editor.value?.isEmpty ? '' : html;
}

const editor = useEditor({
  content: toHtml(props.modelValue),
  extensions: [
    StarterKit.configure({ heading: false, code: false, codeBlock: false, blockquote: false, horizontalRule: false }),
    Underline,
    Highlight,
  ],
  editorProps: { attributes: { class: 'rt-area', spellcheck: 'false' } },
  onUpdate: () => emit('update:modelValue', current()),
});

// Another student: new content.
watch(
  () => props.modelValue,
  (v) => {
    if (!editor.value || v === current()) return;
    editor.value.commands.setContent(toHtml(v), false);
  },
);

onBeforeUnmount(() => editor.value?.destroy());

function toggleHighlight(kind) {
  const ed = editor.value;
  if (!ed) return false;
  if (ed.isActive('hl', { kind })) ed.chain().focus().unsetMark('hl').run();
  else ed.chain().focus().setMark('hl', { kind }).run();
  return true;
}

function run(name) {
  const c = editor.value?.chain().focus();
  if (!c) return;
  if (name === 'bold') c.toggleBold().run();
  else if (name === 'italic') c.toggleItalic().run();
  else if (name === 'underline') c.toggleUnderline().run();
  else if (name === 'bullet') c.toggleBulletList().run();
  else if (name === 'clear') c.unsetMark('hl').run();
}

const offered = () => HIGHLIGHTS.filter((h) => props.highlights.includes(h.key));
</script>

<template>
  <div class="rt" :class="{ compact: props.compact }" @click.stop>
    <div class="rt-bar" role="toolbar">
      <button type="button" class="rt-btn" :class="{ on: editor?.isActive('bold') }" :title="t('rich.bold')" @mousedown.prevent @click="run('bold')"><b>{{ t('rich.b') }}</b></button>
      <button type="button" class="rt-btn" :class="{ on: editor?.isActive('italic') }" :title="t('rich.italic')" @mousedown.prevent @click="run('italic')"><i>{{ t('rich.i') }}</i></button>
      <button type="button" class="rt-btn" :class="{ on: editor?.isActive('underline') }" :title="t('rich.underline')" @mousedown.prevent @click="run('underline')"><u>{{ t('rich.u') }}</u></button>
      <button type="button" class="rt-btn" :class="{ on: editor?.isActive('bulletList') }" :title="t('rich.bullets')" @mousedown.prevent @click="run('bullet')"><Icon name="list" :size="15" /></button>
      <template v-if="offered().length">
        <span class="rt-sep"></span>
        <button
          v-for="(h, i) in offered()"
          :key="h.key"
          type="button"
          class="rt-hl"
          :class="{ on: editor?.isActive('hl', { kind: h.key }) }"
          :style="{ '--hl': h.color, '--hb': h.border }"
          :title="`${t('rich.hl.' + h.key)} (Alt+${HIGHLIGHTS.indexOf(h) + 1})`"
          @mousedown.prevent
          @click="toggleHighlight(h.key)"
        >
          <span class="sw"></span>{{ props.compact ? t('rich.hlShort.' + h.key) : t('rich.hl.' + h.key) }}
        </button>
        <button type="button" class="rt-btn" :title="t('rich.clearHl')" @mousedown.prevent @click="run('clear')"><Icon name="x" :size="14" /></button>
      </template>
    </div>
    <div class="rt-body" :style="{ minHeight: props.minHeight + 'px' }">
      <EditorContent :editor="editor" />
      <span v-if="!props.modelValue && props.placeholder" class="rt-ph">{{ props.placeholder }}</span>
    </div>
  </div>
</template>

<style scoped>
.rt {
  border: 1px solid var(--rule-strong);
  border-radius: var(--radius);
  background: var(--surface);
  overflow: hidden;
}
.rt:focus-within {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-soft);
}
.rt-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  padding: 5px 6px;
  border-bottom: 1px solid var(--rule);
  background: var(--paper);
}
.rt-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 28px;
  padding: 0 6px;
  border: 1px solid transparent;
  border-radius: 5px;
  background: none;
  color: var(--ink-2);
  font-size: 14px;
  cursor: pointer;
}
.rt-btn:hover {
  background: var(--accent-soft);
}
.rt-btn.on {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-ink);
}
.rt-sep {
  width: 1px;
  height: 20px;
  margin: 0 4px;
  background: var(--rule-strong);
}
.rt-hl {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 9px 0 6px;
  border: 1px solid var(--rule-strong);
  border-radius: 5px;
  background: var(--surface);
  color: var(--ink);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.rt-hl .sw {
  width: 16px;
  height: 16px;
  border: 1.5px solid var(--hb);
  border-radius: 3px;
  background: var(--hl);
}
.rt-hl:hover {
  background: var(--hl);
}
.rt-hl.on {
  border-color: var(--hb);
  background: var(--hl);
}
.rt-body {
  position: relative;
  padding: 8px 12px;
  font-size: 15px;
  line-height: 1.6;
  cursor: text;
}
.rt-ph {
  position: absolute;
  top: 8px;
  left: 12px;
  right: 12px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--ink-3);
  pointer-events: none;
}
.compact .rt-ph {
  top: 6px;
  left: 9px;
  right: 9px;
}
.rt-body :deep(.rt-area) {
  outline: none;
  min-height: inherit;
}
.rt-body :deep(p) {
  margin: 0 0 4px;
}
.rt-body :deep(ul),
.rt-body :deep(ol) {
  margin: 0 0 4px;
  padding-left: 22px;
}
.rt-body :deep(mark) {
  padding: 1px 0;
  border-radius: 2px;
  color: inherit;
}
.rt-body :deep(mark[data-hl='spelling']) {
  background: #fde68a;
}
.rt-body :deep(mark[data-hl='grammar']) {
  background: #bbf7d0;
}
.rt-body :deep(mark[data-hl='coherence']) {
  background: #fecaca;
}
.rt-body :deep(mark[data-hl='pronunciation']) {
  background: #e9d5ff;
}
.compact .rt-body {
  padding: 6px 9px;
  font-size: 14px;
}
.compact .rt-hl {
  padding: 0 7px 0 5px;
  font-size: 12px;
}
</style>
