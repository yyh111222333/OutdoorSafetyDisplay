import { computed, ref, shallowReactive } from 'vue'
import { demoHistory, readAlert, type Alert, type AlertInput } from './alerts.ts'
import { dayOf, midnight } from './time.ts'

export const DURATION = 15_000

export interface DisplayApi {
  loadSnapshot(events: AlertInput[]): void
  pushAlert(event: AlertInput): void
  resolve(id: string | number): void
}

declare global {
  interface Window {
    outdoorDisplay?: DisplayApi
  }
}

export function useDisplay(readTime = Date.now, useExamples = true) {
  const start = readTime()
  const day = ref(dayOf(start))
  const demo = ref(useExamples)
  const paused = ref(false)
  const records = shallowReactive(new Map<string, Alert>())
  if (useExamples) {
    for (const item of demoHistory(start)) records.set(item.id, item)
  }

  // 只在事件变化时排序。同一秒抓到的多条记录按接收顺序倒排。
  const slides = computed(() => [...records.values()].reverse().sort((a, b) => b.at - a.at))
  const selected = ref<string | undefined>(slides.value[0]?.id)
  // 主画面、首张缩略图和底部信息共享同一条记录和同一个轮播计时器。
  const previews = computed(() => {
    const list = slides.value
    const first = list.findIndex(item => item.id === selected.value)
    if (first < 0) return []
    return Array.from({ length: Math.min(4, list.length) }, (_, i) => list[(first + i) % list.length])
  })
  const current = computed(() => previews.value[0])
  const nextAt = ref(start + DURATION)
  const wakeAt = computed(() => Math.min(midnight(day.value + 1),
    !paused.value && slides.value.length > 1 ? nextAt.value : Infinity))
  let fireUntil = 0

  function show(item: Alert | undefined, now: number) {
    selected.value = item?.id
    nextAt.value = now + DURATION
    fireUntil = 0
  }

  function checkDay(now: number) {
    if (dayOf(now) === day.value) return
    day.value = dayOf(now)
    records.clear()
    paused.value = false
    show(undefined, now)
  }

  function step(direction = 1) {
    const now = readTime()
    checkDay(now)
    const list = slides.value
    if (!list.length) return
    const index = list.findIndex(item => item.id === selected.value)
    show(list[(index + direction + list.length) % list.length], now)
  }

  function tick() {
    const now = readTime()
    checkDay(now)
    if (paused.value || now < nextAt.value || slides.value.length < 2) return
    // 消防提醒播放期间收到的最新普通抓拍，等到本条结束再展示。
    const latest = slides.value[0]
    if (fireUntil && latest.id !== selected.value && latest.at >= nextAt.value - DURATION) {
      show(latest, now)
    } else {
      step()
    }
  }

  function togglePause() {
    tick()
    if (!current.value) return
    paused.value = !paused.value
    if (!paused.value) nextAt.value = readTime() + DURATION
  }

  function loadSnapshot(inputs: AlertInput[]) {
    if (!Array.isArray(inputs)) return
    const now = readTime()
    checkDay(now)
    const keep = !demo.value && current.value
    demo.value = false
    records.clear()
    for (const input of inputs) {
      const item = readAlert(input, now)
      if (item) records.set(item.id, item)
    }
    // 轮询刷新不能把正在播放的图片反复重置到第一张。
    if (!keep || !records.has(keep.id)) {
      paused.value = false
      show(slides.value[0], now)
    } else {
      tick()
    }
  }

  function resolve(id: string | number) {
    const now = readTime()
    checkDay(now)
    const item = records.get(String(id))
    if (!item || item.resolved) return
    records.set(item.id, { ...item, resolved: true })
    if (selected.value === item.id) fireUntil = 0
  }

  function pushAlert(input: AlertInput) {
    const now = readTime()
    checkDay(now)
    const known = demo.value ? undefined : records.get(String(input?.id))
    const item = readAlert(input, now, known?.type === input?.type ? known : undefined)
    if (!item) return
    if (demo.value) loadSnapshot([])
    records.set(item.id, item)
    if (known) {
      // 同一条抓拍的图片与底部信息一起更新，保留原来的轮播进度。
      if (item.resolved && selected.value === item.id) fireUntil = 0
      return
    }

    const fresh = !item.resolved && now - item.at < DURATION
    if (current.value && !fresh) return
    if (fireUntil > now && item.kind.group !== 'fire') return
    paused.value = false
    show(item, now)
    if (fresh && item.kind.group === 'fire') fireUntil = nextAt.value
  }

  const api: DisplayApi = Object.freeze({ loadSnapshot, pushAlert, resolve })
  return { current, previews, wakeAt, demo, paused, tick, step, togglePause, api }
}
