<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { backgroundUrl, brandEnglish, displayKey, type Alert } from '../alerts'
import { ALERT_DURATION, DURATION } from '../useDisplay'
import WallHeading from './WallHeading.vue'
import CapturePlayer from './CapturePlayer.vue'
import InfoPanel from './InfoPanel.vue'
import MediaFrame from './MediaFrame.vue'
import mark from '../assets/mark.png?inline'

const props = defineProps<{ item?: Alert; poster?: string; elapsed: number; period: number }>()
const failed = ref(false)
const showPoster = computed(() => !props.item && props.poster && !failed.value)
watch(() => props.period, () => { failed.value = false })
defineEmits<{ fullscreen: [] }>()
</script>

<template>
  <svg class="wall" viewBox="0 0 1920 1080" @dblclick="$emit('fullscreen')"
    xmlns="http://www.w3.org/2000/svg" font-family="Microsoft YaHei, Noto Sans SC, sans-serif" fill="#f3faff">
    <defs>
      <linearGradient id="blend" x2="0" y2="1">
        <stop stop-color="#051323"/><stop offset="1" stop-color="#051323" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="edgeLight">
        <stop stop-color="#2595ff" stop-opacity="0"/><stop offset=".28" stop-color="#3494ff"/>
        <stop offset=".5" stop-color="#bbf5ff"/><stop offset=".72" stop-color="#3494ff"/>
        <stop offset="1" stop-color="#2595ff" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <image v-if="!item && !showPoster" :href="backgroundUrl" y="76" width="1920" height="1080" preserveAspectRatio="xMidYMid slice"/>
    <g v-if="showPoster" :key="period" :style="{ '--duration': DURATION + 'ms', '--offset': -elapsed + 'ms' }">
      <image :href="poster" y="124" width="1920" height="956" preserveAspectRatio="xMidYMid meet"
        aria-label="安全宣传图" @error="failed = true"/>
      <rect class="run" y="1076" width="1920" height="4" fill="url(#edgeLight)"/>
    </g>
    <rect v-else y="123" width="1920" height="116" fill="url(#blend)"/>
    <WallHeading/>
    <g v-if="!item && !showPoster" class="slide" transform="translate(0 54)">
      <image :href="mark" x="790" y="197" width="340" height="340"/>
      <text x="968" y="620" text-anchor="middle" font-size="78" letter-spacing="16" font-weight="700"
        fill="url(#titleLight)">江苏新构</text>
      <text x="963.5" y="658" text-anchor="middle" font-family="Arial,sans-serif" font-size="28"
        letter-spacing="7" font-weight="700" fill="#bce4ff">{{ brandEnglish }}</text>
    </g>
    <g v-else-if="item" :key="displayKey(item)" :style="{ '--duration': ALERT_DURATION + 'ms' }">
      <InfoPanel class="slide" transform="translate(28 128)" :item="item"/>
      <MediaFrame transform="translate(504 128)">
        <foreignObject class="slide" x="0" y="0" width="1388" height="928">
          <CapturePlayer :item="item"/>
        </foreignObject>
      </MediaFrame>
    </g>
  </svg>
</template>
