import { computed, ref, shallowRef } from 'vue'
import {
  acceptsEvent, defaultPlaylist, kinds, readAlert, readPlaylist,
  type Alert, type AlertInput, type AlertType, type DisplayItem, type RoutineInput, type ScreenId,
} from './alerts.ts'
import { createDisplayLog, type DisplayStorage } from './displayLog.ts'
import { dayOf, midnight } from './time.ts'

export const DURATION = 15_000
export const ALERT_DURATION = 15_000
export const PREVIEW_SLOTS = 4
export type PreviousCounts = number | Partial<Record<ScreenId, number>>

export interface DisplayApi {
  readonly screen: ScreenId
  setPlaylist(items: RoutineInput[]): void
  loadSnapshot(events: AlertInput[], previousSixDays?: PreviousCounts, playlist?: RoutineInput[]): void
  pushAlert(event: AlertInput): void
  resolve(id: string | number): void
}

declare global {
  interface Window {
    outdoorDisplay?: DisplayApi
  }
}

export function useDisplay(readTime = Date.now, storage?: DisplayStorage, screen: ScreenId = 'personnel') {
  const start = readTime()
  const day = ref(dayOf(start))
  const log = createDisplayLog(day.value, screen, storage)
  const playlist = shallowRef(defaultPlaylist(screen))
  const index = ref(0)
  const held = ref(false)
  const active = shallowRef<Alert>()
  const queue = new Map<string, Alert>()
  const dismissed = new Set<string>()
  const nextAt = ref(start + DURATION)
  const period = ref(0)
  let remaining = DURATION
  const paused = computed(() => held.value && !active.value)
  const wakeAt = computed(() => Math.min(midnight(day.value + 1), paused.value ? Infinity : nextAt.value))

  // 进度条和换片计时同时开始。补图、快照刷新和暂停恢复都不重置进度。
  function startPeriod(now: number) {
    remaining = active.value ? ALERT_DURATION : DURATION
    nextAt.value = now + remaining
    period.value++
  }

  // 插播独占首格，其余格子预览即将恢复的常态节目，不提前曝光待播事件。
  const previews = computed(() => {
    const list = playlist.value
    const items: DisplayItem[] = active.value ? [active.value] : []
    const size = Math.min(PREVIEW_SLOTS - items.length, list.length)
    for (let i = 0; i < size; i++) items.push(list[(index.value + i) % list.length])
    return items
  })
  const current = computed(() => previews.value[0])
  const simCount = ref(0)
  let simId = 0
  let lastSimShown = ''
  const counts = log.counts

  function checkDay(now: number) {
    if (dayOf(now) === day.value) return
    day.value = dayOf(now)
    log.changeDay(day.value)
    simCount.value = 0
    dismissed.clear()
    queue.clear()
    if (active.value) {
      active.value = undefined
      startPeriod(now)
    }
  }

  function setPlaylist(inputs: RoutineInput[]) {
    if (!Array.isArray(inputs)) return
    const list = readPlaylist(inputs, screen)
    if (!list.length) return
    const keep = list.findIndex(slide => slide.id === playlist.value[index.value].id)
    index.value = Math.max(0, keep)
    if (!active.value && keep < 0) startPeriod(readTime())
    playlist.value = list
  }

  function step(direction = 1) {
    const now = readTime()
    checkDay(now)
    if (active.value) return
    const size = playlist.value.length
    index.value = (index.value + direction + size) % size
    startPeriod(now)
  }

  function togglePause() {
    tick()
    if (active.value) return
    held.value = !held.value
    if (held.value) remaining = Math.max(0, nextAt.value - readTime())
    else nextAt.value = readTime() + remaining
  }

  function show(next: Alert | undefined, now: number) {
    active.value = next
    startPeriod(now)
  }

  function showNext(now: number) {
    const next = [...queue.values()].find(item => item.kind.group === 'fire') ?? queue.values().next().value
    if (next) queue.delete(next.id)
    show(next, now)
  }

  function tick() {
    const now = readTime()
    checkDay(now)
    if (paused.value || now < nextAt.value) return
    if (active.value) showNext(now)
    else step()
  }

  function dismiss(id: string, now: number) {
    dismissed.add(id)
    queue.delete(id)
    if (active.value?.id === id && !active.value.simulated) showNext(now)
  }

  function resolve(id: string | number) {
    const now = readTime()
    checkDay(now)
    dismiss(String(id).trim(), now)
  }

  function parse(input: AlertInput, now: number) {
    if (!acceptsEvent(screen, input)) return null
    const id = String(input?.id ?? '').trim()
    const playing = active.value
    const known = playing?.id === id && !playing.simulated ? playing : queue.get(id)
    return readAlert(input, now, known?.type === input?.type ? known : undefined)
  }

  // 推送、轮询和调试共用调度器。现场事件始终优先于调试。
  function receive(item: Alert, now: number, snapshot = false) {
    const { id } = item
    const playing = active.value
    if (item.simulated) {
      if (!playing || playing.simulated) show(item, now)
      return
    }

    if (item.resolved) return dismiss(id, now)
    if (dismissed.has(id)) return
    if (playing?.id === id && !playing.simulated) {
      active.value = item
      return
    }
    if (log.has(id)) return
    // 全量轮询会反复携带历史记录。只对新到的、尚未上屏的记录触发插播。
    if (snapshot && !queue.has(id) && now - item.at >= ALERT_DURATION) return
    queue.set(id, item)
    if (!playing || playing.simulated) return showNext(now)
    if (item.kind.group === 'fire' && playing.kind.group !== 'fire') {
      if (!log.has(playing.id)) queue.set(playing.id, playing)
      showNext(now)
    }
  }

  function pushAlert(input: AlertInput) {
    const now = readTime()
    checkDay(now)
    const item = parse(input, now)
    if (item) receive(item, now)
  }

  function loadSnapshot(inputs: AlertInput[], previousSixDays?: PreviousCounts, slides?: RoutineInput[]) {
    if (!Array.isArray(inputs)) return
    const now = readTime()
    checkDay(now)
    if (slides) setPlaylist(slides)
    log.setPrevious(typeof previousSixDays === 'number' ? previousSixDays : previousSixDays?.[screen])
    const ids = new Set<string>()
    let restored = false
    for (const input of inputs) {
      const item = parse(input, now)
      if (!item) continue
      ids.add(item.id)
      // 仅凭本屏的历史上屏回执恢复计数，不能用抓拍数或通知状态推断。
      if (input.shownAt != null) {
        const at = new Date(input.shownAt).getTime()
        if (item.at <= at && at <= now) {
          if (log.record(item)) restored = true
          queue.delete(item.id)
        }
      }
      receive(item, now, true)
    }
    if (restored) log.save()
    for (const id of queue.keys()) if (!ids.has(id)) queue.delete(id)
    if (active.value && !active.value.simulated && !ids.has(active.value.id)) showNext(now)
  }

  // 由页面在可见帧确认。收到消息、排队和同 ID 补图都不会触发计数。
  function confirmShown(id: string) {
    const now = readTime()
    checkDay(now)
    const item = active.value
    if (!item || item.id !== id || now >= nextAt.value) return
    if (item.simulated) {
      if (lastSimShown !== id && item.isViolation) simCount.value++
      lastSimShown = id
      return
    }
    if (!log.record(item)) return
    log.save()
    return { screen, id, type: item.type, isViolation: item.isViolation, shownAt: new Date(now).toISOString() }
  }

  function simulate(type: AlertType, area: string) {
    if (!acceptsEvent(screen, { type })) return
    const now = readTime()
    checkDay(now)
    const item = readAlert({
      id: 'debug-' + ++simId, type, occurredAt: now, area: area.trim() || kinds[type].area,
      ...(type === 'speeding' && { speed: 36, limit: 20 }),
    }, now)
    if (item) receive({ ...item, simulated: true }, now)
  }

  function endSimulation() {
    if (active.value?.simulated) showNext(readTime())
  }

  const api: DisplayApi = Object.freeze({ screen, setPlaylist, loadSnapshot, pushAlert, resolve })
  return { current, previews, active, counts, wakeAt, period, paused, tick, step, togglePause, api,
    confirmShown, simulate, endSimulation, simCount }
}
