import { dayOf, midnight } from './time.ts'

type Group = 'personnel' | 'fire' | 'traffic'
type Kind = {
  group: Group
  label: string
  title: string
  area: string
}

export const kinds = {
  helmet: { group: 'personnel', label: '安全帽佩戴提醒', title: '请佩戴安全帽', area: '联合厂房' },
  reflective: { group: 'personnel', label: '反光衣穿戴提醒', title: '请穿好反光衣', area: '钢构件加工车间' },
  intrusion: { group: 'personnel', label: '危险区域闯入', title: '请离开危险区', area: '堆场' },
  loitering: { group: 'personnel', label: '区域滞留', title: '请尽快离开', area: '联合厂房' },
  smoking: { group: 'personnel', label: '禁烟提醒', title: '请遵守禁烟规定', area: '联合厂房' },
  speeding: { group: 'traffic', label: '车辆超速', title: '请减速慢行', area: '出入口二' },
  illegal_parking: { group: 'traffic', label: '车辆违停', title: '请规范停车', area: '厂区主干道' },
  wrong_way: { group: 'traffic', label: '车辆逆行', title: '请按规定方向行驶', area: '厂区主干道' },
  collision: { group: 'traffic', label: '人车防撞提醒', title: '请注意避让', area: '厂区主干道' },
  smoke: { group: 'fire', label: '烟雾预警', title: '请远离烟雾', area: '联合厂房' },
  flame: { group: 'fire', label: '明火预警', title: '请远离明火', area: '联合厂房' },
} satisfies Record<string, Kind>

export type AlertType = keyof typeof kinds

export interface AlertInput {
  id: string | number
  type: AlertType
  title?: string
  area?: string
  occurredAt?: number | string
  resolvedAt?: number | string
  resolved?: boolean
  status?: string
  notified?: boolean
  maskedPhoto?: string | null
  maskedThumbnail?: string | null
  maskedVideo?: string | null
  eventOffsetSeconds?: number | null
  speed?: number
  limit?: number
}

export interface Alert {
  id: string
  type: AlertType
  kind: Kind
  title: string
  area: string
  at: number
  resolved: boolean
  maskedPhoto?: string
  maskedThumbnail?: string
  maskedVideo?: string
  eventOffsetSeconds?: number
  speed?: number
  limit?: number
}

const speedValue = (n?: number) =>
  typeof n === 'number' && n >= 0 && n < 1000 ? n : undefined

function mediaUrl(value: string | null | undefined, previous?: string) {
  if (value === undefined) return previous
  return typeof value === 'string' ? value.trim() || undefined : undefined
}

export function readAlert(input: AlertInput, now: number, previous?: Alert): Alert | null {
  if (!input || !Object.prototype.hasOwnProperty.call(kinds, input.type) || !String(input.id ?? '').trim()) return null
  const at = new Date(input.occurredAt ?? previous?.at ?? now).getTime()
  if (!Number.isFinite(at) || at > now || dayOf(at) !== dayOf(now)) return null
  const kind = kinds[input.type]
  const title = input.title ?? previous?.title
  const offset = input.eventOffsetSeconds === undefined ? previous?.eventOffsetSeconds : input.eventOffsetSeconds
  return {
    id: String(input.id), type: input.type, kind, at,
    title: typeof title === 'string' && title.trim() ? title.trim() : kind.title,
    area: String(input.area ?? previous?.area ?? '').trim() || '厂区',
    resolved: previous?.resolved === true || input.resolved === true || input.status === 'archived',
    maskedPhoto: mediaUrl(input.maskedPhoto, previous?.maskedPhoto),
    maskedThumbnail: mediaUrl(input.maskedThumbnail, previous?.maskedThumbnail),
    maskedVideo: mediaUrl(input.maskedVideo, previous?.maskedVideo),
    eventOffsetSeconds: typeof offset === 'number' && Number.isFinite(offset) && offset >= 0 ? offset : undefined,
    speed: speedValue(input.speed ?? previous?.speed), limit: speedValue(input.limit ?? previous?.limit),
  }
}

export function demoHistory(now: number): Alert[] {
  const examples = [
    ['helmet', '11:21:27'],
    ['speeding', '10:17:10'],
    ['reflective', '09:12:53'],
    ['intrusion', '08:08:36'],
  ] as const
  const start = midnight(dayOf(now))
  const times = examples.map(([, time]) => Date.parse('1970-01-01T' + time + 'Z'))
  // 凌晨打开时只使用当日已过去的时间，保持四条示例的先后顺序。
  const latest = Math.min(times[0], now - start)
  const scale = Math.min(1, latest / (times[0] - times[times.length - 1]))
  return examples.map(([type], i) => {
    const at = start + latest - Math.round((times[0] - times[i]) * scale)
    return {
      id: 'demo-' + type, type, kind: kinds[type], title: kinds[type].title, area: kinds[type].area, at, resolved: i > 0,
      ...(type === 'speeding' && { speed: 36, limit: 20 }),
    }
  })
}
