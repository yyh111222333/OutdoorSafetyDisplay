<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import type { DisplayItem } from '../alerts'
import CapturePhoto from './CapturePhoto.vue'
import { clipBounds } from '../clip'

const props = defineProps<{ item?: DisplayItem; paused: boolean }>()
const video = useTemplateRef<HTMLVideoElement>('video')
const playing = ref(false)
const failed = ref(false)
const source = computed(() => props.item?.maskedVideo)
const offset = computed(() => props.item?.mode === 'alert' ? props.item.eventOffsetSeconds : undefined)
let bounds: ReturnType<typeof clipBounds> = null

function play() {
  const el = video.value
  if (!el || !bounds || props.paused || failed.value) return
  el.muted = true
  void el.play().catch(error => {
    if (video.value === el && error.name !== 'AbortError') failed.value = true
  })
}

function prepare() {
  const el = video.value
  if (!el) return
  bounds = clipBounds(el.duration, offset.value)
  if (!bounds) {
    failed.value = true
    return
  }
  el.currentTime = bounds.start
  play()
}

function loopClip() {
  const el = video.value
  if (!el || !bounds || props.paused) return
  if (el.ended || el.currentTime >= bounds.end) {
    el.currentTime = bounds.start
    if (el.paused) play()
  }
}

watch([source, offset], () => {
  video.value?.pause()
  bounds = null
  playing.value = false
  failed.value = false
})
watch(() => props.paused, paused => {
  if (paused) video.value?.pause()
  else play()
})
onBeforeUnmount(() => video.value?.pause())
</script>

<template>
  <div class="capture" :class="{ routine: item?.mode === 'routine' }"
    :aria-label="item?.mode === 'alert' ? item.kind.label : item?.title">
    <CapturePhoto :src="item?.maskedPhoto" :fallback="item?.maskedThumbnail" />
    <video v-if="source && !failed" ref="video" :key="JSON.stringify([source, offset])" :src="source"
      muted playsinline preload="auto" disablepictureinpicture :class="{ playing }"
      @loadedmetadata="prepare" @playing="playing = true" @timeupdate="loopClip"
      @ended="loopClip" @error="failed = true" />
  </div>
</template>
