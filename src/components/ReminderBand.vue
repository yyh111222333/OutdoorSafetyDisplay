<script setup lang="ts">
import { computed } from 'vue'
import { displayKey, kinds, reminderTip, type DisplayItem } from '../alerts'
import type { DisplayCounts } from '../displayLog'

const props = defineProps<{
  item?: DisplayItem
  counts: DisplayCounts
}>()
const warning = computed(() => props.item?.mode === 'alert' && props.item.kind.group === 'fire')
const accent = computed(() => warning.value ? '#ff7b71' : '#ffdc72')
const speed = computed(() => {
  const item = props.item
  if (item?.mode !== 'alert' || item.type !== 'speeding') return []
  return [
    { name: '车速', value: item.speed },
    { name: '限速', value: item.limit },
  ].filter(row => row.value != null)
})
// 同组数值共用字号，避免一行带小数或位数较多时两行大小不一。
function numberSize(values: (number | null | undefined)[], size: number, budget: number) {
  const digits = Math.max(1, ...values.map(value => String(value ?? '—').length))
  return Math.min(size, budget / digits)
}
const speedSize = computed(() => numberSize(speed.value.map(row => row.value), 46, 180))
const words = computed(() => props.item?.title ?? kinds.helmet.title)
const tip = computed(() => {
  const text = reminderTip(props.item)
  return text === words.value ? '' : text
})
const center = computed(() => speed.value.length ? 510 : 726)
const copyWidth = computed(() => speed.value.length ? 820 : 1250)
// 按 1920×1080 画布定字号，只在接口文案超出可用宽度时缩小。
function fitSize(text: string, size: number) {
  return Math.min(size, copyWidth.value / (Math.max(1, Array.from(text).length) * 1.05))
}
const titleSize = computed(() => fitSize(words.value, 76))
const tipSize = computed(() => fitSize(tip.value, 36))
const metrics = computed(() => [
  { label: '今日违规上屏', count: props.counts.today },
  { label: '近7天违规上屏', count: props.counts.week },
])
const countSize = computed(() => numberSize(metrics.value.map(metric => metric.count), 56, 250))
</script>

<template>
  <g transform="translate(0 896)">
    <defs>
      <linearGradient id="sign" x2="0" y2="1">
        <stop stop-color="#132f4a"/><stop offset="1" stop-color="#091c32"/>
      </linearGradient>
      <radialGradient id="signLight" cx=".50" cy="0" r=".76">
        <stop stop-color="#205480"/><stop offset="1" stop-color="#0d2948"/>
      </radialGradient>
      <linearGradient id="signFacet" x2=".9" y2=".3">
        <stop stop-color="#32658f" stop-opacity=".55"/><stop offset="1" stop-color="#244362" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="signLip">
        <stop stop-color="#75bcf3" stop-opacity=".25"/>
        <stop offset=".38" stop-color="#88d9ff" stop-opacity=".7"/>
        <stop offset=".78" stop-color="#75bcf3" stop-opacity=".17"/>
        <stop offset="1" stop-color="#c6eeff" stop-opacity=".35"/>
      </linearGradient>
    </defs>
    <rect width="1920" height="184" fill="url(#sign)"/>
    <path d="M0 0H1466L1374 184H0Z" fill="url(#signLight)"/>
    <path d="M0 0H186L94 184H0Z" fill="url(#signFacet)"/>
    <path d="M1374 184L1466 0H1500L1408 184Z" fill="url(#signFacet)" opacity=".6"/>
    <rect width="1920" height="1.5" fill="url(#signLip)"/>
    <Transition name="copy">
      <g :key="displayKey(item)">
        <g text-anchor="middle">
          <text :x="center" :y="(tip ? 65 : 92) + titleSize * .36" :font-size="titleSize"
            :letter-spacing="titleSize * .05" :fill="accent" font-weight="700">{{ words }}</text>
          <text v-if="tip" :x="center" :y="139 + tipSize * .36" :font-size="tipSize"
            :letter-spacing="tipSize * .04" fill="#e1f1ff" font-weight="500">{{ tip }}</text>
        </g>
        <g v-for="(line, i) in speed" :key="line.name" :transform="'translate(964 ' + (speed.length === 1 ? 106 : 75 + 62 * i) + ')'">
          <text y="-3" font-size="30" fill="#cee7fb">{{ line.name }}</text>
          <text x="190" :font-size="speedSize" font-weight="700" text-anchor="end"
            :fill="line.name === '车速' ? accent : '#f3fbff'" font-family="Bahnschrift, Arial, sans-serif">{{ line.value }}</text>
          <text x="202" font-size="26">km/h</text>
        </g>
      </g>
    </Transition>
    <g v-for="(metric, i) in metrics" :key="metric.label" :transform="'translate(' + (1552 + 224*i) + ' 0)'" text-anchor="middle">
      <text y="66" font-weight="500" font-size="26" letter-spacing="1" fill="#c3dcf0">{{ metric.label }}</text>
      <text :y="118 + countSize * .36" font-weight="700" font-family="Bahnschrift, Arial, sans-serif"
        :font-size="countSize" fill="#87e7fb">{{ metric.count ?? '—' }}<tspan v-if="metric.count != null" dx="8" font-size="26" font-weight="500" fill="#b0d7ea" font-family="Microsoft YaHei, Noto Sans SC, sans-serif">次</tspan></text>
    </g>
  </g>
</template>
