<script setup lang="ts">
import { computed, watch } from 'vue'
import CapturePlayer from './CapturePlayer.vue'
import ThumbnailRail from './ThumbnailRail.vue'
import type { Alert } from '../alerts'
import { captureDate, clockTime } from '../time'

const props = defineProps<{ items: Alert[]; paused: boolean }>()
const item = computed(() => props.items[0])
const showSpeed = computed(() => item.value?.type === 'speeding'
  && (item.value.speed != null || item.value.limit != null))
const urgent = computed(() => item.value?.kind.group === 'fire' && !item.value.resolved)

// 右侧已加载缩略图时，提前缓存下一条的主图，避免切换时等待大图。
watch(() => props.items[1]?.maskedPhoto, url => {
  if (url && props.items[1]?.maskedThumbnail) new Image().src = url
}, { immediate: true })

// 为右侧地点及车速预留宽度，后端提供较长的提醒时适当缩小字号。
const titleFit = computed(() => {
  const chars = item.value?.title.length || 1
  return Math.max(3.6, (showSpeed.value ? 34 : 54) / chars) + 'vw'
})
</script>

<template>
  <figure class="event" :class="{ urgent }">
    <div class="stage">
      <div class="viewer">
        <Transition name="scene" :css="!!item">
          <CapturePlayer :key="item?.id" :item="item" :paused="paused" />
        </Transition>
      </div>
      <ThumbnailRail :items="items" />
    </div>
    <figcaption>
      <Transition name="copy" :css="!!item">
        <div v-if="item" :key="item.id" class="caption">
          <h1 :style="{ '--title-fit': titleFit }">{{ item.title }}</h1>
          <div class="speed" v-if="showSpeed">
            <strong v-if="item.speed != null">车速 {{ item.speed }} km/h</strong>
            <span v-if="item.limit != null">限速 {{ item.limit }} km/h</span>
          </div>
          <div class="meta">
            <strong>{{ item.area }}</strong>
            <time :datetime="new Date(item.at).toISOString()">
              <span>{{ captureDate(item.at) }}</span>
              <span class="clock">{{ clockTime(item.at) }}</span>
            </time>
          </div>
        </div>
        <div v-else class="tip">进入作业区请佩戴安全帽</div>
      </Transition>
    </figcaption>
  </figure>
</template>
