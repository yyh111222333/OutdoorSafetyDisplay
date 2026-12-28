<script setup lang="ts">
import { computed, watch } from 'vue'
import { displayKey, type DisplayItem } from '../alerts'
import type { DisplayCounts } from '../displayLog'
import { ALERT_DURATION, DURATION } from '../useDisplay'
import { captureDate, clockTime } from '../time'
import WallHeading from './WallHeading.vue'
import CapturePlayer from './CapturePlayer.vue'
import ThumbnailRail from './ThumbnailRail.vue'
import ReminderBand from './ReminderBand.vue'

const props = defineProps<{
  title: string
  period: number
  items: DisplayItem[]
  paused: boolean
  counts: DisplayCounts
}>()
defineEmits<{ fullscreen: [] }>()
const item = computed(() => props.items[0])
const event = computed(() => item.value?.mode === 'alert' ? item.value : undefined)
const accent = computed(() => event.value?.kind.group === 'fire' ? '#ff7b71' : '#9deaff')
watch(() => props.items[1]?.maskedPhoto, src => {
  if (src && props.items[1]?.maskedThumbnail && typeof Image !== 'undefined') new Image().src = src
}, { immediate: true })
</script>

<template>
  <svg class="wall" viewBox="0 0 1920 1080" preserveAspectRatio="none"
    xmlns="http://www.w3.org/2000/svg" font-family="Microsoft YaHei, Noto Sans SC, sans-serif" fill="#f3faff">
    <defs>
      <radialGradient id="glass" cx=".5" cy=".44" r=".8">
        <stop stop-color="#163653"/><stop offset="1" stop-color="#0a1f35"/>
      </radialGradient>
      <linearGradient id="shade" x2="0" y2="1">
        <stop stop-color="#041729" stop-opacity="0"/><stop offset="1" stop-color="#031226" stop-opacity=".95"/>
      </linearGradient>
      <path id="main" d="M0 13L13 0H1375L1388 13V731L1375 744H13L0 731Z"/>
      <clipPath id="mainClip"><use href="#main"/></clipPath>
    </defs>
    <rect width="1920" height="1080" fill="#051323"/>
    <WallHeading :title="title"/>
    <g transform="translate(32 128)" @dblclick="$emit('fullscreen')">
      <use href="#main" fill="url(#glass)"/>
      <g clip-path="url(#mainClip)">
        <foreignObject x="0" y="0" width="1388" height="744">
          <div xmlns="http://www.w3.org/1999/xhtml" class="media">
            <Transition name="scene">
              <CapturePlayer :key="displayKey(item)" :item="item" :paused="paused"/>
            </Transition>
          </div>
        </foreignObject>
        <Transition name="detail">
          <g v-if="event" :key="displayKey(event)">
            <rect y="580" width="1388" height="164" fill="url(#shade)"/>
            <rect x="32" y="670" width="130" height="46" rx="5" :fill="accent"/>
            <text x="97" y="702" text-anchor="middle" font-size="24" font-weight="700" letter-spacing="1" fill="#082337">{{ event.isViolation ? '违规警示' : '现场预警' }}</text>
            <text x="184" y="706" font-size="36" font-weight="700" fill="#f5fbff">{{ event.kind.label }}<tspan
              dx="24" :font-size="Math.min(30, 484 / Array.from(event.area).length)" fill="#d1e5f7" font-weight="500">{{ event.area }}</tspan></text>
            <text x="1356" y="705" font-size="26" text-anchor="end" fill="#b3cade">{{ captureDate(event.at) }}<tspan dx="16" font-weight="600" font-size="30" font-family="Bahnschrift,Arial,sans-serif" fill="#e5f4ff">{{ clockTime(event.at) }}</tspan></text>
          </g>
        </Transition>
        <rect x="13" y="739" width="1362" height="4" fill="#18415a" opacity=".75"/>
        <rect :key="period" x="13" y="739" width="1362" height="4" class="run"
          :style="{ '--duration': (event ? ALERT_DURATION : DURATION) + 'ms' }"
          :fill="event ? accent : '#56cee5'" opacity=".9"/>
      </g>
      <use href="#main" class="scene-frame" :stroke="event ? accent : '#264963'" :stroke-opacity="event ? .46 : 1"
        stroke-width="1.5" fill="none" pointer-events="none"/>
    </g>
    <ThumbnailRail :items="items" :accent="accent"/>
    <ReminderBand :item="item" :counts="counts"/>
  </svg>
</template>
