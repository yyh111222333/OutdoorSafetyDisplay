<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const props = defineProps<{ src?: string; fallback?: string }>()
const failed = ref<string[]>([])
watch(() => [props.src, props.fallback], () => { failed.value = [] })
const photo = computed(() => [props.src, props.fallback].find(url => url && !failed.value.includes(url)))
</script>

<template>
  <img v-if="photo" :key="photo" :src="photo" draggable="false" alt=""
    @error="failed.push(($event.target as HTMLImageElement).getAttribute('src')!)" />
</template>
