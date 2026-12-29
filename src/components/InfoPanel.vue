<script setup lang="ts">
import { computed } from 'vue'
import { rules, type Alert } from '../alerts'
import { clockTime } from '../time'
import RuleIcon from './RuleIcon.vue'

const { item } = defineProps<{ item: Alert }>()
const detail = computed(() => {
  const e = item
  if (e.type !== 'speeding') return ''
  return [e.speed != null && '车速 ' + e.speed + ' km/h', e.limit != null && '限速 ' + e.limit + ' km/h']
    .filter(Boolean).join('　')
})
const message = computed(() => {
  const e = item
  if (e.tip !== undefined) return e.tip || e.title
  if (e.type === 'reflective' && e.title === e.kind.title) return '进入作业区，请穿好反光衣'
  return e.title
})

// 优先在标点处分行，避免中文标点单独落到下一行。
function lines(text: string) {
  const comma = text.indexOf('，')
  if (comma > 3 && Math.abs(comma - text.length / 2) < 5) return [text.slice(0, comma), text.slice(comma + 1)]
  if (text.length <= 13) return [text]
  const mid = Math.ceil(text.length / 2)
  return [text.slice(0, mid), text.slice(mid)]
}
const copy = computed(() => lines(message.value))
const rowCount = computed(() => copy.value.length + (detail.value ? 1 : 0))
const titleY = computed(() => 198 - (rowCount.value - 1) * 18)
const lineGap = computed(() => rowCount.value > 2 ? 36 : 46)
const messageY = computed(() => titleY.value + (rowCount.value > 2 ? 56 : 60))
function textSize(text: string, width: number, size: number) {
  const units = Array.from(text).reduce((n, char) => n + (/[0-9a-z .\/]/.test(char) ? .62 : 1), 0)
  return Math.min(size, width / Math.max(1, units))
}
</script>

<template>
  <g>
    <defs>
      <linearGradient id="panelBase" x2=".12" y2="1">
        <stop stop-color="#102f58"/><stop offset=".45" stop-color="#061b38"/><stop offset="1" stop-color="#081a35"/>
      </linearGradient>
      <linearGradient id="panelEdge" x2=".55" y2="1">
        <stop stop-color="#5aabe0"/><stop offset=".24" stop-color="#28527e"/><stop offset=".82" stop-color="#183357"/>
        <stop offset="1" stop-color="#305b86"/>
      </linearGradient>
      <linearGradient id="headingWash">
        <stop stop-color="#246baa" stop-opacity=".72"/><stop offset=".66" stop-color="#134177" stop-opacity=".56"/>
        <stop offset="1" stop-color="#10335e" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="safeHeading">
        <stop stop-color="#087865" stop-opacity=".76"/><stop offset=".66" stop-color="#0d7165" stop-opacity=".26"/>
        <stop offset="1" stop-color="#0f4e60" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="ruleWash">
        <stop stop-color="#1c9788" stop-opacity=".16"/><stop offset="1" stop-color="#0c5356" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="hotType" x2="0" y2="1">
        <stop stop-color="#ffceba"/><stop offset="1" stop-color="#ff8577"/>
      </linearGradient>
      <radialGradient id="panelGlow" cx=".5" cy="1" r=".88">
        <stop stop-color="#185dae" stop-opacity=".8"/><stop offset="1" stop-color="#0b2957" stop-opacity="0"/>
      </radialGradient>
      <path id="infoPanel" d="M0 14L14 0H438L452 14V914L438 928H14L0 914Z"/>
      <clipPath id="infoClip"><use href="#infoPanel"/></clipPath>
    </defs>

    <use href="#infoPanel" fill="url(#panelBase)" fill-opacity=".78"/>
    <g clip-path="url(#infoClip)">
      <path d="M0 0H452V92H0Z" fill="url(#headingWash)"/>
      <path d="M0 91H266L283 82H452" fill="none" stroke="#518bc2" stroke-opacity=".6" stroke-width="1.5"/>
      <path d="M0 91H265L282 82H377" fill="none" stroke="url(#edgeLight)" stroke-width="2"/>
      <ellipse cx="162" cy="91" rx="128" ry="9" fill="url(#lightPool)" opacity=".56"/>
      <text x="30" y="61" font-size="37" font-weight="700" letter-spacing="3">{{ item.isViolation ? '违规信息' : '现场预警' }}</text>

      <g aria-hidden="true">
        <rect y="94" width="452" height="232" fill="url(#panelGlow)"/>
        <g transform="translate(226 326)">
          <g fill="none" stroke="#549cf8" stroke-opacity=".27">
            <ellipse rx="262" ry="30"/>
            <ellipse rx="213" ry="21"/>
            <ellipse rx="172" ry="14" stroke-opacity=".62"/>
          </g>
          <ellipse rx="194" ry="16" fill="url(#lightPool)"/>
        </g>
      </g>
      <g text-anchor="middle">
        <text x="226" :y="titleY" :font-size="textSize(item.kind.label, 384, 59)"
          fill="url(#hotType)" font-weight="700">{{ item.kind.label }}</text>
        <text v-for="(line, i) in copy" :key="i" x="226" :y="messageY + i * lineGap"
          :font-size="textSize(line, 382, detail ? 30 : 32)" font-weight="500">{{ line }}</text>
        <text v-if="detail" x="226" :y="messageY + copy.length * lineGap"
          :font-size="textSize(detail, 382, 26)" fill="#a7e4ff">{{ detail }}</text>
      </g>
      <text x="30" y="388" :font-size="textSize(item.area, 250, 26)" fill="#c0daef">{{ item.area }}</text>
      <text x="422" y="388" text-anchor="end" font-family="Bahnschrift,Arial,sans-serif" font-size="28" fill="#9acee9">{{ clockTime(item.at) }}</text>

      <path d="M0 417H452V499H0Z" fill="url(#safeHeading)"/>
      <path d="M0 417H452M0 499H238L253 490H452" fill="none" stroke="#3897a4" stroke-opacity=".48"/>
      <text x="30" y="471" font-size="35" font-weight="700" letter-spacing="3" fill="#d9fff3">安全提示</text>
      <g v-for="(rule, i) in rules[item.kind.group]" :key="rule.icon" :transform="'translate(0 ' + (570 + i * 104) + ')'">
        <path d="M0 -51H436V29H0Z" fill="url(#ruleWash)"/>
        <path v-if="i" d="M29 -63H424" stroke="#448294" stroke-opacity=".36"/>
        <RuleIcon :name="rule.icon" transform="translate(55 -11)"/>
        <text x="102" fill="#cef9eb" font-size="31" font-weight="600">{{ rule.text }}</text>
      </g>
      <rect y="836" width="452" height="92" fill="url(#headingWash)" opacity=".29"/>
      <text x="228" y="893" text-anchor="middle" font-weight="600" font-size="28" letter-spacing="5" fill="#c5e0fe">安全第一　预防为主</text>
    </g>
    <use href="#infoPanel" fill="none" stroke="url(#panelEdge)" stroke-width="1.5"/>
  </g>
</template>
