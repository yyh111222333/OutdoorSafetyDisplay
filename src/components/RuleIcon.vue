<script setup lang="ts">
const paths = {
  helmet: 'M3.5 15v-1a8.5 8.5 0 0 1 6-8M20.5 15v-1a8.5 8.5 0 0 0-6-8M10 11 9.5 5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1l-.5 6M3 15h18a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1Z',
  signpost: 'M12 2v2m0 5v3m0 5v5M4 4h14l3 2.5L18 9H4ZM20 12H6l-3 2.5L6 17h14Z',
  megaphone: 'M7 9H4a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h3l10 4V5L7 9v6M4.5 15 6 21h3l-1-5M20 9a5 5 0 0 1 0 6',
  gauge: 'M4 19a10 10 0 1 1 16 0ZM12 6V8M5.5 9l1.4 1.4M4 14h2m12 0h2M12 15l5-6M13.3 15a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 1 1 2.6 0Z',
  road: 'M6 4 2 20M18 4l4 16M12 4v12m-4-7 4-5 4 5M12 19v1',
  pedestrian: 'M15.8 4a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 1 1 3.6 0ZM5 12l1.5-3L12 7l3 4 4 1M12 7l-2 7 5 3 1 5M10 14l-2 5-4 2',
  flame: 'M12 22a8 8 0 0 1-8-8c0-3 1.5-5.6 3.5-7.3 0 2.2.8 3.7 2 4.6C13 8.4 12.5 4.6 11.6 2 16.7 4.1 20 9.4 20 14a8 8 0 0 1-8 8ZM12 22c-4 0-4.5-4.3 0-8.5 4.5 4.2 4 8.5 0 8.5Z',
  siren: 'M5 17v-5a7 7 0 0 1 14 0v5M3 17h18v4H3ZM9 12a3 3 0 0 1 3-3M12 1v1M4 4 2.5 2.5M20 4l1.5-1.5',
  exit: 'M13 7V3H3v18h10v-4M9 12h13m-5-5 5 5-5 5',
}
defineProps<{ name: keyof typeof paths }>()
</script>

<template>
  <g aria-hidden="true">
    <circle r="28" fill="#10b294" fill-opacity=".17" stroke="#50e7c7" stroke-opacity=".36" stroke-width="1.5"/>
    <path :d="paths[name]" transform="scale(1.7) translate(-12 -12)" fill="none" stroke="#80ffda"
      stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</template>
