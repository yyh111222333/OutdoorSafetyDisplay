import assert from 'node:assert/strict'
import test from 'node:test'
import { clipBounds } from '../src/clip.ts'
import { kinds } from '../src/alerts.ts'
import { captureDate, clockTime } from '../src/time.ts'
import { useDisplay } from '../src/useDisplay.ts'

function setup(start = '2026-12-21T13:30:00+08:00') {
  let now = Date.parse(start)
  const display = useDisplay(() => now)
  return {
    ...display,
    advance(ms) { now += ms; display.tick() },
    stamp(offset = 0) { return new Date(now + offset).toISOString() },
    active() { return display.current.value?.id },
  }
}

test('抓拍年月日和时分秒使用同一北京时间，跨年时同步进位', () => {
  const before = Date.parse('2026-12-31T15:59:59Z')
  const stamp = at => captureDate(at) + ' ' + clockTime(at)
  assert.equal(stamp(before), '2026年12月31日 23:59:59')
  assert.equal(stamp(before + 1000), '2027年01月01日 00:00:00')
})

test('默认四条案例每 15 秒轮换一条，最后一条回到第一条', () => {
  const s = setup()
  assert.equal(s.current.value.kind.title, '请佩戴安全帽')
  assert.equal(clockTime(s.current.value.at), '11:21:27')
  assert.equal(s.current.value.maskedPhoto, undefined)
  s.advance(14999)
  assert.equal(s.active(), 'demo-helmet')
  s.advance(1)
  assert.equal(s.current.value.kind.title, '请减速慢行')
  assert.deepEqual([s.current.value.speed, s.current.value.limit], [36, 20])
  s.advance(15000)
  assert.equal(s.active(), 'demo-reflective')
  s.advance(15000)
  assert.equal(s.active(), 'demo-intrusion')
  s.advance(15000)
  assert.equal(s.active(), 'demo-helmet')
})

test('现场快照替换示例，按时间倒排并保留已处置抓拍，过滤昨天、未来、坏记录', () => {
  const s = setup()
  s.api.loadSnapshot([
    { id: 'yesterday', type: 'smoke', occurredAt: s.stamp(-86400000) },
    { id: 1, type: 'intrusion', occurredAt: s.stamp(-40000), status: 'archived' },
    { id: 2, type: 'speeding', occurredAt: s.stamp(-21000), maskedPhoto: 'two.jpg' },
    { id: 'future', type: 'flame', occurredAt: s.stamp(1000) },
    { id: 'bad', type: 'invalid' }, { id: 'empty-date', type: 'helmet', occurredAt: 'x' }, null,
  ])
  assert.equal(s.demo.value, false)
  assert.equal(s.active(), '2')
  assert.equal(s.current.value.maskedPhoto, 'two.jpg')
  s.advance(15000)
  assert.equal(s.active(), '1')
  assert.equal(s.current.value.resolved, true)
  assert.equal(s.current.value.maskedPhoto, undefined)
  s.advance(15000)
  assert.equal(s.active(), '2')
})

test('连续刷新快照不会重排当前页，移除当前事件后自动补位', () => {
  const s = setup()
  const rows = [{ id: 'a', type: 'helmet' }, { id: 'b', type: 'reflective' }]
  s.api.loadSnapshot(rows)
  for (let i = 0; i < 4; i++) {
    s.advance(5000)
    s.api.loadSnapshot(rows)
  }
  assert.equal(s.active(), 'a')
  s.api.loadSnapshot([rows[1]])
  assert.equal(s.active(), 'b')
  s.advance(60000)
  assert.equal(s.active(), 'b')
  s.api.loadSnapshot([])
  assert.equal(s.current.value, undefined)
})

test('新事件优先。同一事件补图和处置不延长展示，缺值不伪造车速', () => {
  const s = setup()
  s.api.pushAlert({ id: 1, type: 'helmet', occurredAt: s.stamp(-120000) })
  s.api.pushAlert({ id: 2, type: 'speeding' })
  assert.equal(s.active(), '2')
  assert.equal(s.current.value.speed, undefined)
  s.advance(5000)
  s.api.pushAlert({ id: 2, type: 'speeding', maskedPhoto: 'speed.jpg', speed: 36 })
  s.api.resolve('2')
  assert.equal(s.current.value.maskedPhoto, 'speed.jpg')
  assert.equal(s.current.value.speed, 36)
  assert.equal(s.current.value.resolved, true)
  s.advance(10000)
  assert.equal(s.active(), '1')
  s.advance(15000)
  assert.equal(s.active(), '2')
})

test('消防预警不被普通事件打断，播完优先展示期间新增的抓拍', () => {
  const s = setup()
  s.api.pushAlert({ id: 1, type: 'helmet' })
  s.api.pushAlert({ id: 2, type: 'flame' })
  s.advance(1000)
  s.api.pushAlert({ id: 3, type: 'speeding' })
  s.advance(13999)
  assert.equal(s.active(), '2')
  s.advance(1)
  assert.equal(s.active(), '3')
})

test('暂停时可手动切换。现场新抓拍立即恢复轮播', () => {
  const s = setup()
  s.togglePause()
  s.advance(50000)
  assert.equal(s.active(), 'demo-helmet')
  s.step(-1)
  assert.equal(s.active(), 'demo-intrusion')
  s.advance(15000)
  assert.equal(s.active(), 'demo-intrusion')
  s.togglePause()
  s.advance(15000)
  assert.equal(s.active(), 'demo-helmet')
  s.api.loadSnapshot([{ id: 1, type: 'helmet' }])
  s.togglePause()
  s.api.pushAlert({ id: 2, type: 'smoke' })
  assert.equal(s.active(), '2')
  assert.equal(s.paused.value, false)
})

test('即使暂停或只有一张图，北京时间零点也清空，昨日补推不能再次上屏', () => {
  const s = setup('2026-12-31T23:59:59+08:00')
  const last = { id: 1, type: 'smoke', occurredAt: s.stamp(), maskedPhoto: 'one.jpg' }
  s.api.loadSnapshot([last])
  s.togglePause()
  assert.equal(s.wakeAt.value, Date.parse(s.stamp(1000)))
  s.advance(1000)
  s.api.pushAlert(last)
  assert.equal(s.current.value, undefined)
  s.api.pushAlert({ id: 2, type: 'intrusion' })
  assert.equal(s.active(), '2')
  s.advance(30000)
  assert.equal(s.active(), '2')
})

test('所有原有类型都可以轮播，没有 12 条的跑马灯截断', () => {
  const s = setup()
  const rows = Object.keys(kinds).flatMap(type => [1, 2].map(i => ({ type, id: type + i })))
  s.api.loadSnapshot(rows)
  const seen = new Set()
  for (let i = 0; i < rows.length; i++) {
    seen.add(s.active())
    s.advance(15000)
  }
  assert.deepEqual(seen, new Set(rows.map(row => row.id)))
})

test('配置接口后即使首次请求尚未完成也不显示示例，刷新时图和文字同步更新', () => {
  const now = Date.parse('2026-12-21T13:30:00+08:00')
  const s = useDisplay(() => now, false)
  assert.equal(s.demo.value, false)
  assert.equal(s.current.value, undefined)
  const event = { id: 'c1', type: 'helmet', occurredAt: now, area: '南门' }
  s.api.loadSnapshot([event])
  assert.equal(s.current.value.title, '请佩戴安全帽')
  s.api.loadSnapshot([{ ...event, title: '请系好帽带', maskedPhoto: '/masked/1.jpg' }])
  assert.equal(s.current.value.title, '请系好帽带')
  assert.equal(s.current.value.maskedPhoto, '/masked/1.jpg')
  assert.equal(s.current.value.area, '南门')
})

test('同一 ID 既能同时修改图片和下方信息，也能单独补图、清图，轮播不重新计时', () => {
  const s = setup()
  const event = { id: 'c2', type: 'speeding' }
  s.api.loadSnapshot([{ id: 'c1', type: 'helmet', occurredAt: s.stamp(-20000) }])
  s.api.pushAlert({ ...event, speed: 36, limit: 20 })
  const at = s.stamp(-500)
  s.advance(5000)
  s.api.pushAlert({ ...event, title: '请注意限速', area: '东门', occurredAt: at,
    speed: 33, maskedPhoto: '/masked/2.jpg' })
  assert.equal(s.current.value.maskedPhoto, '/masked/2.jpg')
  s.api.pushAlert({ ...event, maskedPhoto: '/masked/3.jpg' })
  const item = s.current.value
  assert.equal(item.maskedPhoto, '/masked/3.jpg')
  assert.equal(item.title, '请注意限速')
  assert.equal(item.area, '东门')
  assert.equal(item.at, Date.parse(at))
  assert.deepEqual([item.speed, item.limit], [33, 20])
  s.api.pushAlert({ ...event, maskedPhoto: null, title: '' })
  assert.equal(s.current.value.maskedPhoto, undefined)
  assert.equal(s.current.value.title, '请减速慢行')
  s.advance(10000)
  assert.equal(s.active(), 'c1')
})

test('右侧按当天轮播顺序展示四张抓拍，首张始终对应主画面', () => {
  const s = setup()
  const rows = Array.from({ length: 6 }, (_, index) => ({
    id: String(index), type: 'helmet', maskedPhoto: index + '.jpg', maskedVideo: index + '.mp4',
    occurredAt: s.stamp(-index * 20000),
  }))
  const rail = () => {
    assert.equal(s.current.value, s.previews.value[0])
    return s.previews.value.map(item => item.id)
  }
  s.api.loadSnapshot(rows)
  assert.deepEqual(rail(), ['0', '1', '2', '3'])
  s.advance(15000)
  assert.deepEqual(rail(), ['1', '2', '3', '4'])
  assert.equal(s.current.value.maskedVideo, '1.mp4')
  s.step(-1)
  s.step(-1)
  assert.deepEqual(rail(), ['5', '0', '1', '2'])
  s.api.pushAlert({ id: 'new', type: 'speeding' })
  assert.deepEqual(rail(), ['new', '0', '1', '2'])
  s.api.loadSnapshot(rows.slice(0, 2))
  assert.deepEqual(rail(), ['0', '1'])
  s.advance(15000)
  assert.deepEqual(rail(), ['1', '0'])
  s.api.loadSnapshot(rows.slice(0, 1))
  assert.deepEqual(rail(), ['0'])
  s.advance(86400000)
  assert.deepEqual(rail(), [])
})

test('按同一事件补传缩略图、视频与时间点，保留抓拍和原轮播进度', () => {
  const s = setup()
  const event = { id: 10, type: 'helmet' }
  s.api.loadSnapshot([{ ...event, maskedPhoto: 'full.jpg' }, { id: 11, type: 'smoking', occurredAt: s.stamp(-20000) }])
  s.advance(5000)
  s.api.pushAlert({ ...event, maskedVideo: ' clip.mp4 ', maskedThumbnail: 'thumb.jpg', eventOffsetSeconds: 12 })
  assert.equal(s.current.value.maskedPhoto, 'full.jpg')
  assert.equal(s.current.value.maskedVideo, 'clip.mp4')
  assert.equal(s.current.value.eventOffsetSeconds, 12)
  assert.equal(s.previews.value[0].maskedThumbnail, 'thumb.jpg')
  s.api.pushAlert({ ...event, maskedVideo: null, eventOffsetSeconds: null })
  assert.equal(s.current.value.maskedVideo, undefined)
  assert.equal(s.current.value.eventOffsetSeconds, undefined)
  s.advance(10000)
  assert.equal(s.active(), '11')
})

test('未指定时间点播放短片，指定后截取前后各五秒并限制在录像范围内', () => {
  assert.deepEqual(clipBounds(8), { start: 0, end: 8 })
  assert.deepEqual(clipBounds(120, 28), { start: 23, end: 33 })
  assert.deepEqual(clipBounds(120, 2), { start: 0, end: 7 })
  assert.deepEqual(clipBounds(120, 118), { start: 113, end: 120 })
  assert.equal(clipBounds(10, 11), null)
  assert.equal(clipBounds(0, 0), null)
})
