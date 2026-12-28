<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { displayKey, type DisplayItem } from '../alerts'
import { clockTime } from '../time'
import { PREVIEW_SLOTS } from '../useDisplay'
import CapturePhoto from './CapturePhoto.vue'

const props = defineProps<{ items: DisplayItem[]; accent: string }>()
const rowHeight = 744 / PREVIEW_SLOTS
const slots = computed(() => Array.from({ length: PREVIEW_SLOTS }, (_, i) => props.items[i]))
const active = computed(() => props.items[0]?.mode === 'alert')
const movement = ref('rail-swap')
// 行号跟随队列移动，避免短列表循环时把第一行穿过中间几行移到末尾。
const firstRow = ref(0)
watch(() => props.items, (next, old) => {
  if (old[1] && displayKey(old[1]) === displayKey(next[0])) {
    firstRow.value++
    movement.value = 'rail-up'
  } else if (next[1] && displayKey(next[1]) === displayKey(old[0])) {
    firstRow.value--
    movement.value = 'rail-down'
  } else {
    movement.value = 'rail-swap'
  }
})
</script>

<template>
  <g transform="translate(1440 128)" aria-label="安全警示轮播列表" :style="{ '--row-height': rowHeight + 'px' }">
    <defs>
      <linearGradient id="frost" x2=".38" y2="1">
        <stop stop-color="#2d5271" stop-opacity=".84"/>
        <stop offset=".45" stop-color="#183653" stop-opacity=".7"/>
        <stop offset="1" stop-color="#112940" stop-opacity=".75"/>
      </linearGradient>
      <radialGradient id="diffusion">
        <stop stop-color="#64c5ff" stop-opacity=".32"/><stop offset="1" stop-color="#458ee8" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="glassRim" x2="0" y2="1">
        <stop stop-color="#c2faff" stop-opacity=".25"/>
        <stop offset=".5" stop-color="#b5daef" stop-opacity=".14"/>
        <stop offset="1" stop-color="#a9d7ff" stop-opacity=".12"/>
      </linearGradient>
      <linearGradient id="playing" x2=".85" y2=".75">
        <stop stop-color="#ccefff" stop-opacity=".22"/><stop offset=".5" stop-color="#6fd9ff" stop-opacity=".23"/>
        <stop offset="1" stop-color="#31b1ea" stop-opacity=".11"/>
      </linearGradient>
      <linearGradient id="incidentGlass" x2=".92" y2=".5">
        <stop stop-color="#1b97c7" stop-opacity=".72"/>
        <stop offset=".48" stop-color="#125d90" stop-opacity=".86"/>
        <stop offset="1" stop-color="#0b385e" stop-opacity=".92"/>
      </linearGradient>
      <linearGradient id="tileShade" x2=".3" y2="1">
        <stop stop-color="#061629" stop-opacity=".8"/><stop offset="1" stop-color="#0d263d" stop-opacity=".6"/>
      </linearGradient>
      <filter id="matte">
        <feTurbulence type="fractalNoise" baseFrequency=".78" stitchTiles="stitch"/>
        <feColorMatrix type="saturate" values="0"/>
      </filter>
      <pattern id="grain" patternUnits="userSpaceOnUse" width="128" height="128">
        <rect width="128" height="128" filter="url(#matte)"/>
      </pattern>
      <rect id="railShape" width="448" height="744" rx="16"/>
      <clipPath id="queue"><use href="#railShape"/></clipPath>
      <rect id="tile" x="20" y="29" width="228" height="128" rx="6"/>
      <clipPath id="tileClip"><use href="#tile"/></clipPath>
    </defs>
    <g clip-path="url(#queue)">
      <!-- 磨砂底和首行高亮固定，滚动时不对文字和抓拍图应用滤镜。 -->
      <g aria-hidden="true">
        <ellipse cx="20" cy="62" rx="354" ry="310" fill="url(#diffusion)"/>
        <ellipse cx="456" cy="578" rx="340" ry="342" fill="url(#diffusion)"/>
        <use href="#railShape" fill="url(#frost)"/>
        <use href="#railShape" fill="url(#grain)" opacity=".055"/>
        <rect v-if="items.length" x="8" y="8" width="432" :height="rowHeight - 16" rx="8"
          fill="url(#playing)" stroke="url(#glassRim)"/>
        <g class="rail-focus" :opacity="active ? 1 : 0">
          <rect x="8" y="8" width="432" :height="rowHeight - 16" rx="8"
            fill="url(#incidentGlass)" :stroke="accent" stroke-opacity=".44"/>
          <rect x="7" :y="rowHeight / 2 - 42" width="5" height="84" rx="2.5" :fill="accent"/>
        </g>
        <path v-for="n in PREVIEW_SLOTS - 1" v-show="n !== 1 || !items.length" :key="n"
          :d="'M20 ' + n * rowHeight + 'H428'" stroke="#c6e5ff" stroke-opacity=".15"/>
      </g>
      <TransitionGroup :name="movement" tag="g">
        <g v-for="(entry, i) in slots" :key="(firstRow + i) + '/' + displayKey(entry)">
          <g class="rail-row"
             :transform="'translate(0 ' + i * rowHeight + ')'"
             :aria-current="entry && !i ? 'true' : undefined"
             :aria-label="entry?.mode === 'alert' ? entry.kind.label + ' ' + clockTime(entry.at)
               : entry ? entry.kind.short + '，' + entry.kind.hint : undefined">
            <g clip-path="url(#tileClip)">
              <use href="#tile" fill="url(#tileShade)"/>
              <foreignObject v-if="entry?.maskedThumbnail || entry?.maskedPhoto" x="20" y="29" width="228" height="128">
                <div xmlns="http://www.w3.org/1999/xhtml" class="media">
                  <CapturePhoto :src="entry.maskedThumbnail" :fallback="entry.maskedPhoto"/>
                </div>
              </foreignObject>
            </g>
            <use href="#tile" fill="none" :stroke="entry?.mode === 'alert' ? accent : !i ? '#8ce9ff' : '#abcde8'"
              :stroke-opacity="!i && entry ? .86 : .16"/>
            <g v-if="entry" transform="translate(344 0)" text-anchor="middle">
              <template v-if="entry.mode === 'alert'">
                <text y="82" :font-size="Math.min(30, 164 / entry.kind.label.length)" font-weight="700" fill="#fff">{{ entry.kind.label }}</text>
                <text y="125" font-size="26" font-family="Bahnschrift,Arial,sans-serif" letter-spacing="1" :fill="accent">{{ clockTime(entry.at) }}</text>
              </template>
              <template v-else>
                <text y="82" font-size="30" :font-weight="i ? 600 : 700" :fill="i ? '#e0edf9' : '#fff'">{{ entry.kind.short }}</text>
                <text y="125" font-size="22" font-weight="500" :fill="i ? '#a8c4db' : '#a4f2ff'">{{ entry.kind.hint }}</text>
              </template>
            </g>
          </g>
        </g>
      </TransitionGroup>
    </g>
    <use href="#railShape" fill="none" stroke="url(#glassRim)" pointer-events="none"/>
  </g>
</template>
