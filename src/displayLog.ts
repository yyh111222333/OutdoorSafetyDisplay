import { computed, ref } from 'vue'
import type { Alert, ScreenId } from './alerts.ts'

export type DisplayStorage = Pick<Storage, 'getItem' | 'setItem'>
export interface DisplayCounts {
  today: number
  week: number
}

const validCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

// 只保存当日已展示的 ID 和各日次数。图片、地点和模拟事件不落盘。
export function createDisplayLog(startDay: number, screen: ScreenId, storage?: DisplayStorage) {
  const key = 'xingou.outdoor.shown.v1.' + screen
  let day = startDay
  const ids = new Set<string>()
  const totals: Record<number, number> = {}
  const today = ref(0)
  const previous = ref(0)
  const counts = computed<DisplayCounts>(() => ({ today: today.value, week: today.value + previous.value }))

  function previousSixDays() {
    let sum = 0
    for (let i = 1; i <= 6; i++) sum += totals[day - i] ?? 0
    return sum
  }

  try {
    const saved = JSON.parse(storage?.getItem(key) ?? 'null')
    for (let i = 1; i <= 6; i++) {
      const n = saved?.totals?.[day - i]
      if (validCount(n)) totals[day - i] = n
    }
    previous.value = previousSixDays()
    if (saved?.day === day && Array.isArray(saved.ids) && validCount(saved.totals?.[day])) {
      for (const id of saved.ids) if (typeof id === 'string') ids.add(id)
      today.value = saved.totals[day]
    }
  } catch { /* 离线设备可能不允许本地存储，仍可用内存计数。 */ }

  function save() {
    totals[day] = today.value
    try {
      storage?.setItem(key, JSON.stringify({ day, ids: [...ids], totals }))
    } catch { /* 存储不可写时继续播放。 */ }
  }

  function changeDay(next: number) {
    day = next
    for (const d of Object.keys(totals).map(Number)) {
      if (d < day - 6 || d >= day) delete totals[d]
    }
    ids.clear()
    today.value = 0
    previous.value = previousSixDays()
    save()
  }

  function record(item: Alert) {
    if (item.simulated || ids.has(item.id)) return false
    ids.add(item.id)
    if (item.isViolation) today.value++
    return true
  }

  function setPrevious(count?: number) {
    if (validCount(count)) previous.value = count
  }

  return { counts, changeDay, record, save, setPrevious, has: (id: string) => ids.has(id) }
}
