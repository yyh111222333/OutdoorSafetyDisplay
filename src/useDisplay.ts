import { computed, ref, shallowRef } from 'vue'
import {
  acceptsEvent, kinds, readAlert,
  type Alert, type AlertInput, type AlertType, type ScreenId,
} from './alerts.ts'
import { createDisplayLog, type DisplayStorage } from './displayLog.ts'
import { dayOf, midnight } from './time.ts'

export const DURATION = 10_000
export const ALERT_DURATION = 15_000
export type PreviousCounts = number | Partial<Record<ScreenId, number>>

export interface DisplayApi {
  readonly screen: ScreenId
  /** 兼容旧接入端，忽略传入的节目。 */
  setPlaylist(items: unknown): void
  loadSnapshot(events: AlertInput[], previousSixDays?: PreviousCounts, playlist?: unknown): void
  pushAlert(event: AlertInput): void
  resolve(id: string | number): void
}

declare global {
  interface Window {
    outdoorDisplay?: DisplayApi
  }
}

export function useDisplay(readTime = Date.now, storage?: DisplayStorage, screen: ScreenId = 'personnel', synced = false, posterCount = 0) {
  const cycle = (posterCount + 1) * DURATION
  const start = readTime()
  const day = ref(dayOf(start))
  const log = createDisplayLog(day.value, screen, storage)
  const active = shallowRef<Alert>()
  const queue = new Map<string, Alert>()
  const dismissed = new Set<string>()
  // 第 0 页只在每轮开头显示一次。固定终端按时钟对齐，单机预览从头开始。
  let origin = synced ? 0 : start
  let saved = 0
  const number = ref(0)
  const elapsed = ref(0)
  const period = ref(0)
  const held = ref(false)
  const paused = computed(() => held.value && !active.value)
  const page = computed(() => active.value ? 'alert' : number.value ? 'poster' : 'standby')
  const nextAt = ref(0)
  const wakeAt = computed(() => Math.min(midnight(day.value + 1), paused.value ? Infinity : nextAt.value))
  updatePage(start)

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
    if (active.value) show(undefined, now)
  }

  function updatePage(now: number) {
    const offset = ((now - origin) % cycle + cycle) % cycle
    number.value = Math.floor(offset / DURATION)
    elapsed.value = offset % DURATION
    nextAt.value = now + DURATION - elapsed.value
    period.value++
  }

  function selectPage(target: number) {
    if (active.value) return
    const now = readTime()
    synced = false
    saved = target * DURATION
    origin = now - saved
    updatePage(now)
  }

  function syncClock() {
    if (active.value) return
    synced = true
    held.value = false
    origin = 0
    updatePage(readTime())
  }

  function togglePause() {
    tick()
    if (active.value) return
    const now = readTime()
    synced = false
    if (!held.value) saved = now - origin
    else {
      origin = now - saved
      updatePage(now)
    }
    held.value = !held.value
  }

  function show(next: Alert | undefined, now: number) {
    // 连续插播只记一次断点。固定屏回到同一时间轴，单机或手动预览继续原页。
    if (!active.value && next && !held.value) saved = now - origin
    active.value = next
    if (next) nextAt.value = now + ALERT_DURATION
    else {
      if (!synced) origin = now - saved
      updatePage(now)
    }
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
    else updatePage(now)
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

  function loadSnapshot(inputs: AlertInput[], previousSixDays?: PreviousCounts) {
    if (!Array.isArray(inputs)) return
    const now = readTime()
    checkDay(now)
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

  function simulate(type: AlertType, area: string, photo?: string) {
    if (!acceptsEvent(screen, { type })) return
    const now = readTime()
    checkDay(now)
    const item = readAlert({
      id: 'debug-' + ++simId, type, occurredAt: now, area: area.trim() || kinds[type].area, maskedPhoto: photo,
      ...(type === 'speeding' && { speed: 36, limit: 20 }),
    }, now)
    if (item) receive({ ...item, simulated: true }, now)
  }

  function endSimulation() {
    if (active.value?.simulated) showNext(readTime())
  }

  const api: DisplayApi = Object.freeze({
    screen, loadSnapshot, pushAlert, resolve,
    // 旧版宿主可能在推送前调用该方法，保留入口以免中断后续事件。
    setPlaylist() {},
  })
  return { active, counts, page, number, elapsed, period, paused, selectPage, togglePause, syncClock,
    wakeAt, tick, api, confirmShown, simulate, endSimulation, simCount }
}
