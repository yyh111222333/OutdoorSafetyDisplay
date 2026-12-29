<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { startFeed } from './feed'
import { backgroundUrl, selectScreen, wallTitle } from './alerts'
import { useDisplay } from './useDisplay'
import AlertPanel from './components/AlertPanel.vue'
import DebugPanel from './components/DebugPanel.vue'

const feedUrl = document.querySelector<HTMLMetaElement>('meta[name="outdoor-feed"]')?.content.trim()
const terminal = document.querySelector<HTMLMetaElement>('meta[name="outdoor-screen"]')?.content
const posters: string[] = JSON.parse(document.getElementById('outdoor-posters')?.textContent || '[]')
const screen = selectScreen(window.location.search, terminal)
const synced = !!terminal || new URLSearchParams(location.search).has('screen')
document.title = wallTitle
let storage: Storage | undefined
try { storage = window.localStorage } catch { /* 设备禁止本地存储时按本次运行计数。 */ }
const { active, page, number, elapsed, period, paused, selectPage, togglePause, syncClock,
  wakeAt, tick, api, confirmShown, simulate, endSimulation } = useDisplay(Date.now, storage, screen, synced, posters.length)
const debug = ref(false)
const visible = ref(!document.hidden)
let stopFeed: (() => void) | undefined

function fullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  else void document.documentElement.requestFullscreen?.().catch(() => {})
}

function handleKey(e: KeyboardEvent) {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
  if (e.key === 'F8') debug.value = !debug.value
  else if (debug.value && e.key === 'Escape') debug.value = false
  else if (debug.value) return
  else if (e.key === '1') selectPage(0)
  else if (e.key === '2') selectPage(1)
  else if (e.key === 'ArrowLeft') selectPage(number.value - 1)
  else if (e.key === 'ArrowRight') selectPage(number.value + 1)
  else if (e.key === ' ') togglePause()
  else if (e.key === 'Home') syncClock()
  else if (e.key.toLowerCase() === 'f') fullscreen()
  else return
  e.preventDefault()
}

function onVisibility() {
  visible.value = !document.hidden
  tick()
}

// 等 Vue 更新主画面并进入可见绘制帧。被撤回或未实际展示的消息不回执。
watch([() => active.value?.id, () => active.value?.simulated, visible], ([id, simulated, shown], _, cleanup) => {
  if (!id || !shown) return
  if (!simulated) debug.value = false
  const frame = window.requestAnimationFrame(() => {
    if (document.hidden) return
    const detail = confirmShown(id)
    if (detail) window.dispatchEvent(new CustomEvent('outdoor:shown', { detail }))
  })
  cleanup(() => window.cancelAnimationFrame(frame))
}, { flush: 'post' })

// 提前加载下一张，换页时不用等网络返回图片。
watch(number, n => {
  if (posters[n]) new Image().src = posters[n]
}, { immediate: true })

// 只在换页、插播结束或北京时间零点唤醒。标签页恢复可见时重新校时。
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
  window.addEventListener('pageshow', onVisibility)
  document.addEventListener('visibilitychange', onVisibility)
  window.outdoorDisplay = api
  if (feedUrl) stopFeed = startFeed(feedUrl, api)
})
onUnmounted(() => {
  stopFeed?.()
  window.removeEventListener('keydown', handleKey)
  window.removeEventListener('pageshow', onVisibility)
  document.removeEventListener('visibilitychange', onVisibility)
  if (window.outdoorDisplay === api) delete window.outdoorDisplay
})
</script>

<template>
  <main id="screen" :aria-label="wallTitle" :data-screen="screen" :data-page="page" :data-paused="paused"
    :data-mode="active ? (active.simulated ? 'simulation' : 'alert') : page">
    <img class="screen-backdrop" :src="backgroundUrl" alt="" aria-hidden="true" draggable="false"/>
    <AlertPanel :item="active" :poster="posters[number - 1]" :elapsed="elapsed" :period="period" @fullscreen="fullscreen" />
    <DebugPanel v-if="debug" :screen="screen" :active="active" @close="debug = false"
      @simulate="(type, area, photo) => { simulate(type, area, photo); debug = false }"
      @end="endSimulation(); debug = false" />
  </main>
</template>
