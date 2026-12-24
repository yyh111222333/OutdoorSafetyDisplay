<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue'
import { startFeed } from './feed'
import { useDisplay } from './useDisplay'
import AlertPanel from './components/AlertPanel.vue'

const feedUrl = document.querySelector<HTMLMetaElement>('meta[name="outdoor-feed"]')?.content.trim()
const { previews, wakeAt, tick, paused, step, togglePause, api } = useDisplay(Date.now, !feedUrl)
let stopFeed: (() => void) | undefined

function fullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  else void document.documentElement.requestFullscreen?.().catch(() => {})
}

function handleKey(e: KeyboardEvent) {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
  if (e.key === 'ArrowLeft') step(-1)
  else if (e.key === 'ArrowRight') step()
  else if (e.key === ' ') togglePause()
  else if (e.key.toLowerCase() === 'f') fullscreen()
  else return
  e.preventDefault()
}

// 只在换片或北京时间零点唤醒。标签页恢复可见时重新校时。
watch(wakeAt, (deadline, _, cleanup) => {
  let timer: number
  function schedule() {
    const remaining = deadline - Date.now()
    if (remaining > 0) timer = window.setTimeout(schedule, remaining)
    else tick()
  }
  schedule()
  cleanup(() => window.clearTimeout(timer))
}, { immediate: true })

onMounted(() => {
  window.addEventListener('keydown', handleKey)
  window.addEventListener('pageshow', tick)
  document.addEventListener('visibilitychange', tick)
  window.outdoorDisplay = api
  if (feedUrl) stopFeed = startFeed(feedUrl, api.loadSnapshot)
})
onUnmounted(() => {
  stopFeed?.()
  window.removeEventListener('keydown', handleKey)
  window.removeEventListener('pageshow', tick)
  document.removeEventListener('visibilitychange', tick)
  if (window.outdoorDisplay === api) delete window.outdoorDisplay
})
</script>

<template>
  <main id="screen" aria-label="危险行为抓拍轮播" :data-paused="paused" @dblclick="fullscreen">
    <AlertPanel :items="previews" :paused="paused" />
  </main>
</template>
