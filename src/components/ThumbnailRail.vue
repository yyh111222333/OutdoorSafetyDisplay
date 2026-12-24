<script setup lang="ts">
import { ref, watch } from 'vue'
import type { Alert } from '../alerts'
import CapturePhoto from './CapturePhoto.vue'

const props = defineProps<{ items: Alert[] }>()
const motion = ref('')
watch(() => props.items, (items, before) => {
  if (!items.length || !before.length || items[0].id === before[0].id) return
  motion.value = before[1]?.id === items[0].id ? 'up' : 'down'
})
</script>

<template>
  <aside class="rail" aria-label="抓拍缩略图">
    <Transition :name="motion" :css="!!items.length && !!motion">
      <div class="track" :key="items[0]?.id">
        <div v-for="index in 4" :key="index" class="thumbnail"
          :aria-current="index === 1 && !!items.length ? 'true' : undefined">
          <CapturePhoto :src="items[index - 1]?.maskedThumbnail" :fallback="items[index - 1]?.maskedPhoto" />
        </div>
      </div>
    </Transition>
  </aside>
</template>
