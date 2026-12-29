import { dayOf } from './time.ts'

export type ScreenId = 'personnel' | 'traffic'
type Group = ScreenId | 'fire'
type Kind = {
  group: Group
  label: string
  title: string
  tip: string
  area: string
}

export const kinds = {
  helmet: {
    group: 'personnel', label: '未戴安全帽', area: '联合厂房',
    title: '进场请戴好安全帽', tip: '调好帽箍，系紧帽带',
  },
  reflective: {
    group: 'personnel', label: '未穿反光衣', area: '钢构件加工车间',
    title: '请穿好反光衣', tip: '穿在工装外，露出前后反光条',
  },
  intrusion: {
    group: 'personnel', label: '闯入危险区', area: '堆场',
    title: '危险区域请绕行', tip: '未经许可，请勿越过警戒线',
  },
  loitering: {
    group: 'personnel', label: '违规滞留', area: '联合厂房',
    title: '作业区请勿逗留', tip: '等候或休息，请到作业区外的安全地点',
  },
  smoking: {
    group: 'personnel', label: '禁烟区吸烟', area: '联合厂房',
    title: '请勿吸烟', tip: '进入禁烟区前，请将烟头彻底熄灭',
  },
  speeding: {
    group: 'traffic', label: '车辆超速', area: '出入口二',
    title: '请减速慢行', tip: '遵守厂区限速，注意行车安全',
  },
  illegal_parking: {
    group: 'traffic', label: '车辆违停', area: '厂区主干道',
    title: '请在指定区域停车', tip: '请勿占用运输通道和消防车道',
  },
  wrong_way: {
    group: 'traffic', label: '车辆逆行', area: '厂区主干道',
    title: '请勿逆行', tip: '看清方向标识，按箭头指示通行',
  },
  collision: {
    group: 'traffic', label: '人车防撞提醒', area: '厂区主干道',
    title: '请注意避让叉车', tip: '叉车转弯或倒车时，请勿靠近',
  },
  smoke: {
    group: 'fire', label: '烟雾预警', area: '联合厂房',
    title: '请远离烟雾', tip: '发现异常冒烟，立即报告现场负责人',
  },
  flame: {
    group: 'fire', label: '明火预警', area: '联合厂房',
    title: '请远离明火', tip: '发现火灾，立即拨打 119 报警',
  },
} satisfies Record<string, Kind>

export type AlertType = keyof typeof kinds

export const wallTitle = 'AI+厂区安全信息管控屏'
export const brandEnglish = 'JIANGSU XINGOU'
export const backgroundUrl = './assets/blue-horizon.png'

// 脱敏样图只供 F8 手动调试，现场事件始终使用本条消息的媒体。
export const debugPhotos: Partial<Record<AlertType, string>> = {
  helmet: './assets/reminders/helmet-01.webp?v=2',
  reflective: './assets/reminders/vest-20.webp?v=2',
  smoking: './assets/reminders/smoking-27.webp?v=2',
  collision: './assets/reminders/forklift-30.webp?v=2',
}

export const gates = { personnel: '出入口一', traffic: '出入口二' }
export const rules = {
  personnel: [
    { icon: 'helmet', text: '规范穿戴防护用品' },
    { icon: 'signpost', text: '遵守区域通行规则' },
    { icon: 'megaphone', text: '发现异常立即报告' },
  ],
  traffic: [
    { icon: 'gauge', text: '遵守厂区限速' },
    { icon: 'road', text: '按标识方向通行' },
    { icon: 'pedestrian', text: '注意避让行人和叉车' },
  ],
  fire: [
    { icon: 'flame', text: '远离起火区域' },
    { icon: 'siren', text: '及时报警并报告险情' },
    { icon: 'exit', text: '沿疏散通道撤离' },
  ],
} as const

export function selectScreen(query: string, fallback?: string): ScreenId {
  const value = new URLSearchParams(query).get('screen')
  if (value === 'personnel' || value === 'traffic') return value
  return fallback === 'traffic' ? 'traffic' : 'personnel'
}

// 左上角和宽高均为相对原画面的比例。时间以原视频起点为零，单位为秒。
export interface Detection {
  x: number
  y: number
  width: number
  height: number
  label?: string
  start?: number
  end?: number
}

export interface AlertInput {
  id: string | number
  type: AlertType
  screen?: ScreenId
  title?: string
  tip?: string
  maskedPhoto?: string | null
  maskedThumbnail?: string | null
  maskedVideo?: string | null
  boxes?: Detection[] | null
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

export interface Alert extends Content {
  mode: 'alert'
  boxes: Detection[]
  simulated: boolean
  isViolation: boolean
  area: string
  at: number
  resolved: boolean
  eventOffsetSeconds?: number
  speed?: number
  limit?: number
}

// 同名的调试和现场事件必须创建独立播放器，避免继承上一条的画面。
export function displayKey(item: Alert) {
  return (item.simulated ? 'debug:' : 'alert:') + item.id
}

const speedValue = (n?: number) =>
  typeof n === 'number' && n >= 0 && n < 1000 ? n : undefined

function mediaUrl(value: string | null | undefined, previous?: string) {
  if (value === undefined) return previous
  return typeof value === 'string' ? value.trim() || undefined : undefined
}

function readContent(input: AlertInput, previous?: Content): Content | null {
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

// 屏别只标识物理终端。两屏接收相同类别，保留服务端显式指定的发布范围。
export function acceptsEvent(screen: ScreenId, input: Pick<AlertInput, 'type' | 'screen'>) {
  return !!input && (input.screen == null || input.screen === screen) && Object.hasOwn(kinds, input.type)
}

function readBoxes(input: AlertInput, previous?: Alert): Detection[] {
  if (input.boxes === undefined) return previous?.boxes ?? []
  if (!Array.isArray(input.boxes)) return []
  return input.boxes.filter(box =>
    box && [box.x, box.y, box.width, box.height].every(Number.isFinite)
    && box.x >= 0 && box.y >= 0 && box.width > 0 && box.height > 0
    && box.x + box.width <= 1 && box.y + box.height <= 1
    && (box.label === undefined || typeof box.label === 'string')
    && (box.start === undefined || Number.isFinite(box.start) && box.start >= 0)
    && (box.end === undefined || Number.isFinite(box.end) && box.end > (box.start ?? 0)))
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
    ...content, mode: 'alert', simulated: false, at, boxes: readBoxes(input, previous),
    isViolation: typeof input.isViolation === 'boolean' ? input.isViolation
      : previous?.isViolation ?? (content.kind.group !== 'fire' && input.type !== 'collision'),
    area: String(input.area ?? previous?.area ?? '').trim() || '厂区',
    resolved: input.resolved === true || input.status === 'archived' || input.resolvedAt != null,
    eventOffsetSeconds: typeof offset === 'number' && Number.isFinite(offset) && offset >= 0 ? offset : undefined,
    speed: speedValue(input.speed ?? previous?.speed), limit: speedValue(input.limit ?? previous?.limit),
  }
}

// 接口可明确给出提示（含空串）。缺省时按实际地点选用提示，补传地点后同步更新。
export function reminderTip(item?: Alert): string {
  if (!item) return kinds.helmet.tip
  if (item.tip !== undefined) return item.tip
  const { type, area } = item
  if (type === 'intrusion' && /^(构件堆场|堆场|南堆场)$|吊装区/.test(area)) {
    return '严禁在吊起的构件下方停留或通行'
  }
  if (type === 'loitering' && /堆场|装卸区/.test(area)) {
    return '装卸构件时，请在警戒线外等候'
  }
  return item.kind.tip
}
