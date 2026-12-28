<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { startFeed } from './feed'
import { screens, selectScreen } from './alerts'
import { useDisplay } from './useDisplay'
import AlertPanel from './components/AlertPanel.vue'
import DebugPanel from './components/DebugPanel.vue'

const feedUrl = document.querySelector<HTMLMetaElement>('meta[name="outdoor-feed"]')?.content.trim()
const screen = selectScreen(window.location.search, document.querySelector<HTMLMetaElement>('meta[name="outdoor-screen"]')?.content)
const profile = screens[screen]
const pageTitle = '江苏新构 · ' + profile.gate + ' · ' + profile.title
document.title = pageTitle
let storage: Storage | undefined
try { storage = window.localStorage } catch { /* 设备禁止本地存储时按本次运行计数。 */ }
const { previews, counts, active, wakeAt, period, tick, paused, step, togglePause, api,
  confirmShown, simulate, endSimulation, simCount } = useDisplay(Date.now, storage, screen)
const debug = ref(false)
const visible = ref(!document.hidden)
const metrics = computed(() => active.value?.simulated
  ? { today: counts.value.today + simCount.value, week: counts.value.week + simCount.value }
  : counts.value)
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
  else if (e.key === 'ArrowLeft') step(-1)
  else if (e.key === 'ArrowRight') step()
  else if (e.key === ' ') togglePause()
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
  <main id="screen" :aria-label="pageTitle" :data-screen="screen" :data-paused="paused"
    :data-mode="active ? (active.simulated ? 'simulation' : 'alert') : 'routine'">
    <AlertPanel :title="profile.title" :items="previews" :counts="metrics" :paused="paused" :period="period" @fullscreen="fullscreen" />
    <DebugPanel v-if="debug" :screen="screen" :active="active" @close="debug = false"
      @simulate="(type, area) => { simulate(type, area); debug = false }"
      @end="endSimulation(); debug = false" />
  </main>
</template>
