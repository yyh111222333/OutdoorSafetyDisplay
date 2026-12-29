<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import mark from '../assets/mark.png?inline'
import { captureDate, clockTime, dayOf } from '../time'
import { brandEnglish, wallTitle } from '../alerts'
const now = ref(Date.now())
let timer: number
onMounted(() => { timer = window.setInterval(() => { now.value = Date.now() }, 1000) })
onUnmounted(() => window.clearInterval(timer))
</script>

<template>
  <g>
    <defs>
      <linearGradient id="header" x2="0" y2="1">
        <stop stop-color="#132f4c"/><stop offset=".78" stop-color="#0b2037"/><stop offset="1" stop-color="#051323"/>
      </linearGradient>
      <linearGradient id="canopy" x2="0" y2="1">
        <stop stop-color="#0e2743"/><stop offset=".72" stop-color="#153a5d"/><stop offset="1" stop-color="#1a537b"/>
      </linearGradient>
      <linearGradient id="rim">
        <stop stop-color="#458ec2" stop-opacity=".42"/><stop offset=".28" stop-color="#66ceff"/>
        <stop offset=".5" stop-color="#affaff"/><stop offset=".72" stop-color="#66ceff"/>
        <stop offset="1" stop-color="#458ec2" stop-opacity=".42"/>
      </linearGradient>
      <linearGradient id="wingLight">
        <stop stop-color="#418fcc" stop-opacity=".1"/><stop offset=".67" stop-color="#4dbced" stop-opacity=".68"/>
        <stop offset=".87" stop-color="#5ecbfc"/><stop offset="1" stop-color="#5ecbfc" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="titleLight" x2="0" y2="1">
        <stop stop-color="#fff"/><stop offset="1" stop-color="#ccf3ff"/>
      </linearGradient>
      <radialGradient id="lightPool">
        <stop stop-color="#69edff" stop-opacity=".62"/><stop offset="1" stop-color="#1499f4" stop-opacity="0"/>
      </radialGradient>
      <path id="headerPlate" d="M540 -6L631 85Q636 90 643 90H794L812 102H1108L1126 90H1277Q1284 90 1289 85L1380 -6Z"/>
      <g id="headerWing">
        <path d="M411 0H540L630 90H606L560 44H367Z" fill="#1d4f78" opacity=".38"/>
        <path d="M513 0H538L628 90H603Z" fill="#205580"/>
        <path d="M526 0H534L624 90H616Z" fill="#389fd0"/>
        <path d="M0 99H385L424 60H561L609 108H769" stroke="url(#wingLight)" stroke-width="1.8" fill="none"/>
        <path d="M0 106H388L427 67H558L606 115H680" stroke="url(#wingLight)" opacity=".44" fill="none"/>
      </g>
    </defs>
    <g aria-hidden="true">
      <rect width="1920" height="124" fill="url(#header)"/>
      <use href="#headerWing"/><use href="#headerWing" transform="translate(1920 0) scale(-1 1)"/>
      <use href="#headerPlate" fill="url(#canopy)" stroke="url(#rim)" stroke-width="1.8"/>
      <ellipse cx="960" cy="101" rx="315" ry="23" fill="url(#lightPool)"/>
      <path d="M803 96H1117L1108 102H812Z" fill="url(#rim)"/>
    </g>
    <text id="wallTitle" x="962" y="65" font-size="46" letter-spacing="4" font-weight="700"
      text-anchor="middle" fill="url(#titleLight)">{{ wallTitle }}</text>
    <image :href="mark" x="22" y="15" width="82" height="82"/>
    <text x="110" y="58" font-weight="700" font-size="30" letter-spacing="3">江苏新构</text>
    <text x="111" y="80" font-family="Arial,sans-serif" font-size="13" letter-spacing="1" font-weight="700" fill="#97b8d0">{{ brandEnglish }}</text>
    <g text-anchor="end">
      <text x="1702" y="48" font-size="22" font-weight="500" fill="#c5dcef">{{ captureDate(now).replace('年','.').replace('月','.').replace('日','') }}</text>
      <text x="1703" y="79" font-size="20" letter-spacing="2" fill="#a2bed6">星期{{ '四五六日一二三'[dayOf(now) % 7] }}</text>
      <text x="1887" y="70" font-size="40" font-weight="600" fill="#a3e9ff" font-family="Bahnschrift, Arial, sans-serif">{{ clockTime(now) }}</text>
    </g>
  </g>
</template>
