<script setup lang="ts">
import { backgroundUrl, displayKey, type Alert } from '../alerts'
import { ALERT_DURATION } from '../useDisplay'
import WallHeading from './WallHeading.vue'
import CapturePlayer from './CapturePlayer.vue'
import InfoPanel from './InfoPanel.vue'
import MediaFrame from './MediaFrame.vue'
import mark from '../assets/mark.png?inline'

defineProps<{ item?: Alert }>()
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
    <image v-if="!item" :href="backgroundUrl" y="76" width="1920" height="1080" preserveAspectRatio="xMidYMid slice"/>
    <rect y="123" width="1920" height="116" fill="url(#blend)"/>
    <WallHeading/>
    <g v-if="!item" class="slide" transform="translate(0 54)">
      <image :href="mark" x="790" y="197" width="340" height="340"/>
      <text x="968" y="620" text-anchor="middle" font-size="78" letter-spacing="16" font-weight="700"
        fill="url(#titleLight)">江苏新构</text>
    </g>
    <g v-else :key="displayKey(item)" :style="{ '--duration': ALERT_DURATION + 'ms' }">
      <InfoPanel class="slide" transform="translate(28 128)" :item="item"/>
      <MediaFrame transform="translate(504 128)">
        <foreignObject class="slide" x="0" y="0" width="1388" height="928">
          <CapturePlayer :item="item"/>
        </foreignObject>
      </MediaFrame>
    </g>
  </svg>
</template>
