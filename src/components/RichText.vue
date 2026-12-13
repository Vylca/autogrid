<script setup>
// Formatted text field: bold, italic, underline, lists, and coloured highlights
// with their meaning (student's production). Stores a small HTML subset.
import { onBeforeUnmount, ref, watch } from 'vue';
import { useEditor, EditorContent } from '@tiptap/vue-3';
import { Mark, Node, mergeAttributes } from '@tiptap/core';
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

// One mark per kind of highlight, <mark data-hl="grammar">, so that several
// kinds can be put on the same words (nested marks, shown as stripes).
// Alt+1 to Alt+4: the highlights, in the order of the toolbar.
const markName = (kind) => `hl_${kind}`;
const highlightMarks = HIGHLIGHTS.map((h, i) =>
  Mark.create({
    name: markName(h.key),
    inclusive: false,
    parseHTML() {
      return [{ tag: `mark[data-hl="${h.key}"]` }];
    },
    renderHTML({ HTMLAttributes }) {
      return ['mark', mergeAttributes(HTMLAttributes, { 'data-hl': h.key }), 0];
    },
    addKeyboardShortcuts() {
      return { [`Alt-${i + 1}`]: () => (props.highlights.includes(h.key) ? toggleHighlight(h.key) : false) };
    },
  }),
);

// Missing word: a caret in the colour of the kind of omission (an article
// forgotten: grammar). Alt+Shift+1 to 5, in the order of the highlights.
const missingNode = Node.create({
  name: 'missing',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      kind: {
        default: 'grammar',
        parseHTML: (el) => el.getAttribute('data-miss'),
        renderHTML: (attrs) => ({ 'data-miss': attrs.kind }),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'span[data-miss]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { class: 'miss' }), '\u00a0\u00a0'];
  },
  renderText() {
    return '\u2038';
  },
  addKeyboardShortcuts() {
    return Object.fromEntries(HIGHLIGHTS.map((h, i) => [`Alt-Shift-${i + 1}`, () => (props.highlights.includes(h.key) ? insertMissing(h.key) : false)]));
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
    ...highlightMarks,
    missingNode,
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

// Adds this kind to the selection, over the others, or takes it off.
function toggleHighlight(kind) {
  const ed = editor.value;
  if (!ed) return false;
  ed.chain().focus().toggleMark(markName(kind)).run();
  return true;
}

// Row of kinds under the toolbar, open after a click on "Mot manquant".
const missOpen = ref(false);

// Puts a caret where the cursor is (after the selection, without replacing it).
function insertMissing(kind) {
  const ed = editor.value;
  if (!ed) return false;
  const at = ed.state.selection.to;
  ed.chain().focus().insertContentAt(at, { type: 'missing', attrs: { kind } }).run();
  missOpen.value = false;
  return true;
}

function run(name) {
  const c = editor.value?.chain().focus();
  if (!c) return;
  if (name === 'bold') c.toggleBold().run();
  else if (name === 'italic') c.toggleItalic().run();
  else if (name === 'underline') c.toggleUnderline().run();
  else if (name === 'bullet') c.toggleBulletList().run();
  else if (name === 'clear') {
    for (const h of HIGHLIGHTS) c.unsetMark(markName(h.key));
    c.run();
  }
}

const offered = () => HIGHLIGHTS.filter((h) => props.highlights.includes(h.key));

// A click in the empty part of the field puts the cursor at the end of the text.
function focusBody(e) {
  if (e.target.closest?.('.ProseMirror')) return;
  e.preventDefault();
  editor.value?.chain().focus('end').run();
}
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
          :class="{ on: editor?.isActive(markName(h.key)) }"
          :style="{ '--hl': h.color, '--hb': h.border }"
          :title="`${t('rich.hl.' + h.key)} (Alt+${HIGHLIGHTS.indexOf(h) + 1}). ${t('rich.hlOverlap')}`"
          @mousedown.prevent
          @click="toggleHighlight(h.key)"
        >
          <span class="sw"></span>{{ props.compact ? t('rich.hlShort.' + h.key) : t('rich.hl.' + h.key) }}
        </button>
        <button type="button" class="rt-btn" :title="t('rich.clearHl')" @mousedown.prevent @click="run('clear')"><Icon name="x" :size="14" /></button>
        <span class="rt-sep"></span>
        <button type="button" class="rt-hl rt-miss-btn" :class="{ on: missOpen }" :title="t('rich.missingTitle')" @mousedown.prevent @click="missOpen = !missOpen">
          <span class="miss"></span>{{ props.compact ? t('rich.missingShort') : t('rich.missing') }}
        </button>
      </template>
    </div>
    <div v-if="missOpen && offered().length" class="rt-miss-row">
      <span class="rt-miss-label">{{ t('rich.missingKind') }}</span>
      <button
        v-for="h in offered()"
        :key="h.key"
        type="button"
        class="rt-hl"
        :style="{ '--hl': h.color, '--hb': h.border }"
        :title="`${t('rich.hl.' + h.key)} (${t('rich.missingKey', { n: HIGHLIGHTS.indexOf(h) + 1 })})`"
        @mousedown.prevent
        @click="insertMissing(h.key)"
      >
        <span class="miss" :data-miss="h.key"></span>{{ props.compact ? t('rich.hlShort.' + h.key) : t('rich.hl.' + h.key) }}
      </button>
    </div>
    <div class="rt-body" :style="{ '--rt-min': props.minHeight + 'px' }" @mousedown="focusBody">
      <EditorContent :editor="editor" class="rt-content" />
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
.rt-miss-btn .miss,
.rt-miss-row .miss {
  font-size: 17px;
}
.rt-miss-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  padding: 5px 6px;
  border-bottom: 1px solid var(--rule);
  background: var(--surface);
}
.rt-miss-label {
  margin: 0 4px 0 2px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink-2);
}
.rt-body :deep(.miss.ProseMirror-selectednode) {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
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
  /* The whole field is the writing area, not only the first line. */
  min-height: calc(var(--rt-min) - 16px);
}
.rt-body :deep(p) {
  margin: 0 0 4px;
}
.rt-body :deep(ul),
.rt-body :deep(ol) {
  margin: 0 0 4px;
  padding-left: 22px;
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
