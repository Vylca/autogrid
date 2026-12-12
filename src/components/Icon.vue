<script setup>
const props = defineProps({ name: String, size: { type: Number, default: 18 } });
const paths = {
  plus: 'M12 5v14M5 12h14',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 8h.01',
  minus: 'M5 12h14',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z',
  alert: 'M12 4l9 16H3zM12 10v4M12 17.5h.01',
  x: 'M6 6l12 12M18 6L6 18',
  list: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
  ear: 'M7 9.5a5 5 0 0 1 10 0c0 3.2-3.4 4.2-3.4 7.2a3 3 0 0 1-5.6 1.4M10 9.6a2 2 0 0 1 4 0',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7',
  chat: 'M3.5 5h11v8H8l-4.5 3.5zM14.5 9h6v8.5L17 15h-5.5v-2',
  pen: 'M15 4l5 5L9 20H4v-5zM13 6l5 5',
  swap: 'M6 8h13M15.5 4.5 19 8l-3.5 3.5M18 16H5M8.5 12.5 5 16l3.5 3.5',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM20 20l-4.8-4.8',
  archive: 'M3.5 4.5h17v4h-17zM5 8.5V20h14V8.5M10 12.5h4',
  filter: 'M4 5h16l-6.2 7.6V19l-3.6-1.8v-4.6z',
  calendar: 'M4 6h16v14H4zM4 10h16M8.5 3.5v4M15.5 3.5v4',
  table: 'M3.5 4.5h17v15h-17zM3.5 9.5h17M3.5 14.5h17M9 4.5v15',
  check: 'M5 12.5l4.5 4.5L19 7',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  pin: 'M9 3h6l-1 6 3 3v2H7v-2l3-3zM12 14v7',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  upload: 'M12 16V5M7 10l5-5 5 5M5 20h14',
  grid: 'M4 4h16v16H4zM4 10h16M4 16h16M10 4v16',
  users: 'M9 11a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 4.8a3.2 3.2 0 0 1 0 6M18 14.6c2 .6 3 2.6 3 5.4',
  exam: 'M9 3h6v3H9zM8 4.5H5.5V21h13V4.5H16M8.5 13.5l2.5 2.5 4.5-4.5',
  comment: 'M4 5h16v11H9l-5 4z',
  file: 'M6 3h8l5 5v13H6zM14 3v5h5',
  back: 'M19 12H5M11 6l-6 6 6 6',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18',
  print: 'M7 9V3h10v6M7 17H4v-8h16v8h-3M7 14h10v7H7z',
  reset: 'M4 4v6h6M5.2 15a8 8 0 1 0 1.8-8.4L4 10',
  book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11',
  scissors: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.1 7.9L20 19M8.1 16.1L20 5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5',
  keyboard: 'M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10',
};
</script>

<template>
  <svg
    class="icon"
    :width="props.size"
    :height="props.size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="paths[props.name] || ''" />
  </svg>
</template>
