<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import type { Alert } from '../alerts'
import { clipBounds } from '../clip'

const props = defineProps<{ item: Alert }>()
const video = useTemplateRef<HTMLVideoElement>('video')
const playing = ref(false)
const failed = ref(false)
const broken = ref<string[]>([])
const photoRatio = ref(0)
const seconds = ref(0)
const source = computed(() => props.item.maskedVideo)
const photo = computed(() => [props.item.maskedPhoto, props.item.maskedThumbnail]
  .find(url => url && !broken.value.includes(url)))
const offset = computed(() => props.item.eventOffsetSeconds)
const visibleVideo = computed(() => playing.value && !failed.value)
const ratio = computed(() => {
  const el = video.value
  return visibleVideo.value && el ? el.videoWidth / el.videoHeight : photoRatio.value
})
const boxes = computed(() => {
  if (!ratio.value) return []
  return props.item.boxes.filter(box => {
    if (!visibleVideo.value) return box.start == null && box.end == null
    return (box.start ?? 0) <= seconds.value && (box.end == null || seconds.value < box.end)
  })
})

// 与 object-fit: contain 共用同一原图比例，镜头分辨率改变时识别框也按画面缩放。
const frame = computed(() => {
  const width = Math.min(1388, 928 * ratio.value)
  const height = Math.min(928, 1388 / ratio.value)
  return { width, height, x: (1388 - width) / 2, y: (928 - height) / 2 }
})
const focusX = computed(() => {
  if (props.item.simulated) return props.item.type === 'helmet' ? 8 : 92
})
let bounds: ReturnType<typeof clipBounds> = null

function play() {
  const el = video.value
  if (!el || !bounds || failed.value) return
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
  seconds.value = el.currentTime
  play()
}

function loopClip() {
  const el = video.value
  if (!el || !bounds) return
  if (el.ended || el.currentTime >= bounds.end) {
    el.currentTime = bounds.start
    if (el.paused) play()
  }
  seconds.value = el.currentTime
}

function loaded(e: Event) {
  const img = e.target as HTMLImageElement
  photoRatio.value = img.naturalWidth / img.naturalHeight
}

watch([() => props.item.maskedPhoto, () => props.item.maskedThumbnail], () => { broken.value = [] })
watch(photo, () => { photoRatio.value = 0 })
watch([source, offset], () => {
  video.value?.pause()
  bounds = null
  playing.value = false
  failed.value = false
})
onBeforeUnmount(() => video.value?.pause())
</script>

<template>
  <div xmlns="http://www.w3.org/1999/xhtml" class="capture" :aria-label="item.kind.label">
    <img v-if="photo && !visibleVideo" :key="photo" :src="photo" draggable="false" alt=""
      :style="focusX != null ? { objectFit: 'cover', objectPosition: focusX + '% 50%' } : undefined"
      @load="loaded" @error="broken.push(photo)"/>
    <video v-if="source && !failed" ref="video" :key="JSON.stringify([source, offset])" :src="source"
      muted playsinline preload="auto" disablepictureinpicture :class="{ playing }"
      @loadedmetadata="prepare" @playing="playing = true" @timeupdate="loopClip"
      @ended="loopClip" @error="failed = true"/>
    <svg v-if="boxes.length" class="detections" viewBox="0 0 1388 928" xmlns="http://www.w3.org/2000/svg">
      <g v-for="(box, i) in boxes" :key="i">
        <rect :x="frame.x + box.x * frame.width" :y="frame.y + box.y * frame.height"
          :width="box.width * frame.width" :height="box.height * frame.height" fill="none" stroke="#fa3032" stroke-width="5"/>
        <g :transform="'translate(' + Math.min(1388 - 286, frame.x + box.x * frame.width - 2)
          + ' ' + Math.max(0, frame.y + box.y * frame.height - 48) + ')'">
          <rect :width="Math.min(286, (box.label || item.kind.label).length * 34 + 22)" height="48" fill="#e2262a"/>
          <text x="10" y="36" fill="white" :font-size="Math.min(34, 264 / (box.label || item.kind.label).length)"
            font-weight="700">{{ box.label || item.kind.label }}</text>
        </g>
      </g>
    </svg>
  </div>
</template>
