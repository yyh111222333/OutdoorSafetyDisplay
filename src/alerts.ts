import { dayOf } from './time.ts'

export type ScreenId = 'personnel' | 'traffic'
type Group = ScreenId | 'fire'
type Kind = {
  group: Group
  label: string
  short: string
  hint: string
  title: string
  tip: string
  area: string
}

export const kinds = {
  helmet: {
    group: 'personnel', label: '未戴安全帽', short: '戴好安全帽', hint: '系紧帽带', area: '联合厂房',
    title: '进场请戴好安全帽', tip: '调好帽箍，系紧帽带',
  },
  reflective: {
    group: 'personnel', label: '未穿反光衣', short: '穿好反光衣', hint: '露出反光条', area: '钢构件加工车间',
    title: '请穿好反光衣', tip: '穿在工装外，露出前后反光条',
  },
  intrusion: {
    group: 'personnel', label: '闯入危险区', short: '危险区绕行', hint: '请勿越过警戒线', area: '堆场',
    title: '危险区域请绕行', tip: '未经许可，请勿越过警戒线',
  },
  loitering: {
    group: 'personnel', label: '违规滞留', short: '请勿逗留', hint: '到安全处等候', area: '联合厂房',
    title: '作业区请勿逗留', tip: '等候或休息，请到作业区外的安全地点',
  },
  smoking: {
    group: 'personnel', label: '禁烟区吸烟', short: '请勿吸烟', hint: '彻底熄灭烟头', area: '联合厂房',
    title: '请勿吸烟', tip: '进入禁烟区前，请将烟头彻底熄灭',
  },
  speeding: {
    group: 'traffic', label: '车辆超速', short: '减速慢行', hint: '遵守厂区限速', area: '出入口二',
    title: '请减速慢行', tip: '遵守厂区限速，注意行车安全',
  },
  illegal_parking: {
    group: 'traffic', label: '车辆违停', short: '规范停车', hint: '勿占用消防车道', area: '厂区主干道',
    title: '请在指定区域停车', tip: '请勿占用运输通道和消防车道',
  },
  wrong_way: {
    group: 'traffic', label: '车辆逆行', short: '请勿逆行', hint: '按箭头方向行驶', area: '厂区主干道',
    title: '请勿逆行', tip: '看清方向标识，按箭头指示通行',
  },
  collision: {
    group: 'traffic', label: '人车防撞提醒', short: '避让叉车', hint: '保持安全距离', area: '厂区主干道',
    title: '请注意避让叉车', tip: '叉车转弯或倒车时，请勿靠近',
  },
  smoke: {
    group: 'fire', label: '烟雾预警', short: '烟雾提醒', hint: '远离烟雾', area: '联合厂房',
    title: '请远离烟雾', tip: '发现异常冒烟，立即报告现场负责人',
  },
  flame: {
    group: 'fire', label: '明火预警', short: '明火提醒', hint: '远离明火', area: '联合厂房',
    title: '请远离明火', tip: '发现火灾，立即拨打 119 报警',
  },
} satisfies Record<string, Kind>

export type AlertType = keyof typeof kinds

// 只用于内置常态节目。现场事件和调试插播不能借用历史照片。
export const routinePhotos: Partial<Record<AlertType, readonly string[]>> = {
  helmet: ['./assets/reminders/helmet-01.webp', './assets/reminders/helmet-14.webp'],
  reflective: ['./assets/reminders/vest-20.webp', './assets/reminders/vest-22.webp'],
  smoking: ['./assets/reminders/smoking-27.webp'],
  collision: ['./assets/reminders/forklift-30.webp'],
}

export const screens = {
  personnel: {
    title: '人员安全提醒', gate: '出入口一',
    topics: ['helmet', 'reflective', 'smoking', 'intrusion'],
  },
  traffic: {
    title: '车辆安全提醒', gate: '出入口二',
    topics: ['speeding', 'illegal_parking', 'wrong_way', 'collision'],
  },
} as const satisfies Record<ScreenId, { title: string; gate: string; topics: readonly AlertType[] }>

export function selectScreen(query: string, fallback?: string): ScreenId {
  const value = new URLSearchParams(query).get('screen')
  if (value === 'personnel' || value === 'traffic') return value
  return fallback === 'traffic' ? 'traffic' : 'personnel'
}

export interface RoutineInput {
  id: string | number
  type: AlertType
  screen?: ScreenId
  title?: string
  tip?: string
  maskedPhoto?: string | null
  maskedThumbnail?: string | null
  maskedVideo?: string | null
}

export interface AlertInput extends RoutineInput {
  area?: string
  occurredAt?: number | string
  shownAt?: number | string
  isViolation?: boolean
  resolvedAt?: number | string
  resolved?: boolean
  status?: string
  notified?: boolean
  eventOffsetSeconds?: number | null
  speed?: number
  limit?: number
}

interface Content {
  id: string
  type: AlertType
  kind: Kind
  title: string
  tip?: string
  maskedPhoto?: string
  maskedThumbnail?: string
  maskedVideo?: string
}

export interface Routine extends Content {
  mode: 'routine'
}

export interface Alert extends Content {
  mode: 'alert'
  simulated: boolean
  isViolation: boolean
  area: string
  at: number
  resolved: boolean
  eventOffsetSeconds?: number
  speed?: number
  limit?: number
}

export type DisplayItem = Routine | Alert

// 常态素材、调试和现场推送可以使用相同的 ID。补图时保持同一展示节点。
export function displayKey(item?: DisplayItem) {
  if (!item) return 'empty'
  const source = item.mode === 'alert' && item.simulated ? 'debug' : item.mode
  return source + ':' + item.id
}

const speedValue = (n?: number) =>
  typeof n === 'number' && n >= 0 && n < 1000 ? n : undefined

function mediaUrl(value: string | null | undefined, previous?: string) {
  if (value === undefined) return previous
  return typeof value === 'string' ? value.trim() || undefined : undefined
}

function readContent(input: RoutineInput, previous?: Content): Content | null {
  if (!input || typeof input.type !== 'string' || !Object.hasOwn(kinds, input.type)) return null
  if (typeof input.id !== 'string' && !Number.isFinite(input.id)) return null
  const id = String(input.id).trim()
  if (!id) return null
  const kind = kinds[input.type]
  const title = input.title ?? previous?.title
  return {
    id, type: input.type, kind,
    title: typeof title === 'string' && title.trim() ? title.trim() : kind.title,
    tip: typeof input.tip === 'string' ? input.tip.trim() : previous?.tip,
    maskedPhoto: mediaUrl(input.maskedPhoto, previous?.maskedPhoto),
    maskedThumbnail: mediaUrl(input.maskedThumbnail, previous?.maskedThumbnail),
    maskedVideo: mediaUrl(input.maskedVideo, previous?.maskedVideo),
  }
}

// 事件按类别分流，消防预警可跨屏。显式目标只能进一步缩小接收范围。
export function acceptsEvent(screen: ScreenId, input: Pick<AlertInput, 'type' | 'screen'>) {
  if (!input || (input.screen != null && input.screen !== screen)) return false
  const group = kinds[input.type]?.group
  return group === screen || group === 'fire'
}

// 在按 ID 去重之前分屏，避免同名素材相互覆盖。
export function readPlaylist(inputs: RoutineInput[], screen: ScreenId): Routine[] {
  const slides = new Map<string, Routine>()
  for (const input of inputs) {
    if (!input || (input.screen != null && input.screen !== screen) || kinds[input.type]?.group !== screen) continue
    const content = readContent(input)
    if (content) slides.set(content.id, { ...content, mode: 'routine' })
  }
  return [...slides.values()]
}

export function defaultPlaylist(screen: ScreenId) {
  const topics = screens[screen].topics
  // 每轮仍按四个主题播放，提前排好下一轮的照片，确保右栏与主画面一致。
  const rounds = Math.max(1, ...topics.map(type => routinePhotos[type]?.length ?? 0))
  return Array.from({ length: rounds }, (_, round) => readPlaylist(topics.map(type => {
    const photos = routinePhotos[type]
    const index = photos?.length ? round % photos.length : 0
    return { id: index ? type + '-' + (index + 1) : type, type, maskedPhoto: photos?.[index] }
  }), screen)).flat()
}

export function readAlert(input: AlertInput, now: number, previous?: Alert): Alert | null {
  const content = readContent(input, previous)
  if (!content) return null
  const timestamp = input.occurredAt ?? previous?.at ?? now
  if (typeof timestamp !== 'string' && typeof timestamp !== 'number') return null
  const at = new Date(timestamp).getTime()
  if (!Number.isFinite(at) || at > now || dayOf(at) !== dayOf(now)) return null
  const offset = input.eventOffsetSeconds === undefined ? previous?.eventOffsetSeconds : input.eventOffsetSeconds
  return {
    ...content, mode: 'alert', simulated: false, at,
    isViolation: typeof input.isViolation === 'boolean' ? input.isViolation
      : previous?.isViolation ?? (content.kind.group !== 'fire' && input.type !== 'collision'),
    area: String(input.area ?? previous?.area ?? '').trim() || '厂区',
    resolved: input.resolved === true || input.status === 'archived' || input.resolvedAt != null,
    eventOffsetSeconds: typeof offset === 'number' && Number.isFinite(offset) && offset >= 0 ? offset : undefined,
    speed: speedValue(input.speed ?? previous?.speed), limit: speedValue(input.limit ?? previous?.limit),
  }
}

// 接口可明确给出提示（含空串）。缺省时按实际地点选用提示，补传地点后同步更新。
export function reminderTip(item?: DisplayItem): string {
  if (!item) return kinds.helmet.tip
  if (item.tip !== undefined) return item.tip
  if (item.mode === 'routine') return item.kind.tip
  const { type, area } = item
  if (type === 'intrusion' && /^(构件堆场|堆场|南堆场)$|吊装区/.test(area)) {
    return '严禁在吊起的构件下方停留或通行'
  }
  if (type === 'loitering' && /堆场|装卸区/.test(area)) {
    return '装卸构件时，请在警戒线外等候'
  }
  return item.kind.tip
}
