import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { clipBounds } from '../src/clip.ts'
import { displayKey, kinds, reminderTip, selectScreen } from '../src/alerts.ts'
import { captureDate, clockTime } from '../src/time.ts'
import { useDisplay } from '../src/useDisplay.ts'
import { startFeed } from '../src/feed.ts'

function setup(start = '2026-12-21T13:30:00+08:00', storage, screen = 'personnel') {
  let now = Date.parse(start)
  const display = useDisplay(() => now, storage, screen)
  return {
    ...display,
    advance(ms) { now += ms; display.tick() },
    stamp(offset = 0) { return new Date(now + offset).toISOString() },
    id() { return display.current.value.id },
    show() { return display.confirmShown(display.current.value.id) },
  }
}

const trafficScreen = storage => setup(undefined, storage, 'traffic')

test('独立入口选择屏别，车辆屏按超速、违停、逆行、叉车避让轮播', () => {
  assert.equal(selectScreen(''), 'personnel')
  assert.equal(selectScreen('?screen=traffic'), 'traffic')
  assert.equal(selectScreen('?screen=personnel', 'traffic'), 'personnel')
  assert.equal(selectScreen('?screen=bad', 'traffic'), 'traffic')
  const s = trafficScreen()
  const order = ['speeding', 'illegal_parking', 'wrong_way', 'collision']
  assert.deepEqual(s.previews.value.map(row => row.type), order)
  assert.equal(s.previews.value[3].kind.short, '避让叉车')
  for (const type of order) {
    assert.equal(s.current.value.type, type)
    s.advance(15000)
  }
  assert.equal(s.id(), 'speeding')
})

test('混合下发素材、推送、调试、历史回执和同名事件按屏隔离', () => {
  const memory = new Map()
  const storage = { getItem: k => memory.get(k), setItem: (k, v) => memory.set(k, v) }
  const people = setup(undefined, storage)
  const vehicles = trafficScreen(storage)
  const items = [{ id: 'routine', type: 'reflective' }, { id: 'routine', type: 'wrong_way' }]
  const history = { id: 'history', type: 'smoking', occurredAt: people.stamp(-20000), shownAt: people.stamp(-10000) }
  for (const s of [people, vehicles]) {
    s.api.loadSnapshot([history], { personnel: 3, traffic: 9 }, items)
    s.api.pushAlert({ id: 'mismatch', type: 'helmet', screen: 'traffic' })
    s.api.pushAlert({ id: 'mismatch', type: 'speeding', screen: 'personnel' })
    s.simulate(s === people ? 'speeding' : 'helmet', '')
    assert.equal(s.current.value.mode, 'routine')
    assert.equal(s.current.value.type, s === people ? 'reflective' : 'wrong_way')
    s.api.pushAlert({ id: 'same', type: 'illegal_parking' })
    s.api.pushAlert({ id: 'same', type: 'intrusion' })
    assert.equal(s.current.value.type, s === people ? 'intrusion' : 'illegal_parking')
    assert.equal(s.show().screen, s.api.screen)
    s.advance(15000)
    assert.equal(s.current.value.mode, 'routine')
  }
  assert.deepEqual(people.counts.value, { today: 2, week: 5 })
  assert.deepEqual(vehicles.counts.value, { today: 1, week: 10 })
  assert.equal(setup(undefined, storage).counts.value.today, 2)
  assert.equal(trafficScreen(storage).counts.value.today, 1)
})

test('消防事件默认两屏优先，指定屏别时只打断目标屏', () => {
  const a = setup(), b = trafficScreen()
  for (const s of [a, b]) s.api.pushAlert({ id: 'fire1', type: 'smoke', screen: 'traffic' })
  assert.equal(a.current.value.mode, 'routine')
  assert.equal(b.id(), 'fire1')
  b.api.resolve('fire1')
  for (const s of [a, b]) {
    s.api.pushAlert({ id: 'fire2', type: 'flame' })
    assert.equal(s.id(), 'fire2')
    assert.equal(s.show().isViolation, false)
  }
})

test('进度条和换片共用周期，暂停续播和补图不中断，插播与恢复都重开周期', () => {
  const s = setup()
  const period = s.period.value
  s.advance(9000)
  s.togglePause()
  s.advance(10000)
  s.togglePause()
  assert.equal(s.period.value, period)
  s.advance(5999)
  assert.equal(s.id(), 'helmet')
  s.advance(1)
  assert.equal(s.id(), 'reflective')
  assert.equal(s.period.value, period + 1)
  s.api.pushAlert({ id: 'a', type: 'helmet' })
  s.advance(5000)
  s.api.pushAlert({ id: 'a', type: 'helmet', maskedPhoto: 'ppe.jpg' })
  assert.equal(s.period.value, period + 2)
  s.advance(10000)
  assert.equal(s.id(), 'reflective')
  assert.equal(s.period.value, period + 3)
  s.api.setPlaylist([{ id: 'single', type: 'smoking' }])
  s.advance(15000)
  assert.equal(s.period.value, period + 5)
})

test('抓拍年月日和时分秒使用同一北京时间，跨年时同步进位', () => {
  const before = Date.parse('2026-12-31T15:59:59Z')
  const stamp = at => captureDate(at) + ' ' + clockTime(at)
  assert.equal(stamp(before), '2026年12月31日 23:59:59')
  assert.equal(stamp(before + 1000), '2027年01月01日 00:00:00')
})

test('常态安全提示按顺序循环，右侧只预览四条，不产生抓拍信息和违规上屏次数', () => {
  const s = setup()
  s.advance(14999)
  assert.equal(s.current.value.title, '进场请戴好安全帽')
  for (const type of ['helmet', 'reflective', 'smoking', 'intrusion']) {
    const item = s.current.value
    assert.equal(item.type, type)
    assert.equal(item.mode, 'routine')
    assert.equal(reminderTip(item), kinds[type].tip)
    assert.equal(s.previews.value.length, 4)
    for (const row of s.previews.value) {
      for (const key of ['at', 'area', 'speed', 'limit', 'resolved']) assert.ok(!(key in row))
    }
    assert.equal(s.show(), undefined)
    s.advance(type === 'helmet' ? 1 : 15000)
  }
  assert.equal(s.current.value.type, 'helmet')
  assert.deepEqual(s.counts.value, { today: 0, week: 0 })
})

test('内置照片按屏和主题轮换，右侧预告与下一张主图一致，全程不计违规', () => {
  const lists = {
    personnel: ['helmet-01', 'vest-20', 'smoking-27', null, 'helmet-14', 'vest-22', 'smoking-27', null],
    traffic: [null, null, null, 'forklift-30'],
  }
  for (const [screen, photos] of Object.entries(lists)) {
    const s = setup(undefined, undefined, screen)
    const first = s.current.value
    for (const name of photos) {
      const next = s.previews.value[1]
      const item = s.current.value
      assert.equal(item.mode, 'routine')
      assert.equal(item.maskedPhoto, name ? './assets/reminders/' + name + '.webp' : undefined)
      if (item.maskedPhoto) {
        const bytes = readFileSync(new URL('../public/' + item.maskedPhoto, import.meta.url))
        assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
      }
      assert.equal(s.show(), undefined)
      s.advance(15000)
      assert.equal(s.current.value, next)
    }
    assert.equal(s.current.value, first)
    assert.deepEqual(s.counts.value, { today: 0, week: 0 })
  }
})

test('常态照片不会出现在现场或调试插播中，插播结束后恢复原图，下发节目可独立指定图片', () => {
  for (const [screen, type, offset] of [['personnel', 'helmet', 4], ['traffic', 'collision', 3]]) {
    const s = setup(undefined, undefined, screen)
    for (let i = 0; i < offset; i++) s.step()
    const original = s.current.value
    assert.equal(original.type, type)
    assert.ok(original.maskedPhoto)
    s.simulate(type, '')
    assert.equal(s.current.value.mode, 'alert')
    assert.equal(s.current.value.maskedPhoto, undefined)
    assert.equal(s.current.value.maskedThumbnail, undefined)
    s.endSimulation()
    assert.equal(s.current.value, original)
    s.api.pushAlert({ id: original.id, type })
    assert.equal(s.current.value.mode, 'alert')
    assert.equal(s.current.value.maskedPhoto, undefined)
    assert.equal(s.previews.value[1], original)
    s.api.pushAlert({ id: original.id, type, maskedPhoto: 'live.webp' })
    assert.equal(s.current.value.maskedPhoto, 'live.webp')
    s.api.resolve(original.id)
    assert.equal(s.current.value, original)
    s.api.setPlaylist([{ id: 'custom', type, maskedPhoto: 'custom.webp' }])
    assert.equal(s.current.value.maskedPhoto, 'custom.webp')
    s.api.setPlaylist([{ id: 'custom', type, maskedPhoto: null }])
    assert.equal(s.current.value.maskedPhoto, undefined)
  }
})

test('右侧短提示留在常态行，同 ID 的违规插播独立入场，连续插播和补图保留原有行', () => {
  const s = setup()
  const rail = () => s.previews.value.map(displayKey)
  const before = rail()
  for (const { short, hint } of Object.values(kinds)) {
    assert.notEqual(hint, short)
    assert.ok(hint.length > 0 && hint.length * 22 <= 164)
  }
  s.api.pushAlert({ id: 'helmet', type: 'helmet' })
  const first = rail()
  assert.notEqual(first[0], before[0])
  assert.deepEqual(first.slice(1), before.slice(0, 3))
  s.api.pushAlert({ id: 'helmet', type: 'helmet', maskedPhoto: 'ppe.jpg' })
  assert.deepEqual(rail(), first)
  s.api.pushAlert({ id: 'second', type: 'reflective' })
  s.advance(15000)
  assert.notEqual(rail()[0], first[0])
  assert.deepEqual(rail().slice(1), first.slice(1))
  s.advance(15000)
  assert.deepEqual(rail(), before)
})

test('真实事件打断常态提示，事件结束后重新展示被打断的提示，不循环旧事件', () => {
  const s = trafficScreen()
  s.advance(15000)
  s.advance(13000)
  const resume = s.current.value
  s.api.pushAlert({ id: 1, type: 'speeding', area: '出入口二', speed: 36, limit: 20 })
  assert.equal(s.id(), '1')
  assert.equal(s.current.value.mode, 'alert')
  assert.equal(s.current.value.area, '出入口二')
  assert.equal(s.previews.value[1], resume)
  assert.deepEqual(s.counts.value, { today: 0, week: 0 })
  assert.deepEqual(s.show(), { screen: 'traffic', id: '1', type: 'speeding', isViolation: true, shownAt: s.stamp() })
  s.advance(14999)
  assert.equal(s.id(), '1')
  s.advance(1)
  assert.equal(s.current.value, resume)
  s.api.pushAlert({ id: '1', type: 'speeding', maskedPhoto: 'late.jpg' })
  assert.equal(s.current.value, resume)
  s.advance(15000)
  assert.equal(s.current.value.type, 'wrong_way')
  assert.deepEqual(s.counts.value, { today: 1, week: 1 })
})

test('实际可见才计次，队列、重复推送、未展示即撤销或过期的记录都不计次', () => {
  const s = setup()
  s.api.loadSnapshot([], 15)
  for (const id of ['a', 'b', 'c', 'd']) s.api.pushAlert({ id, type: 'helmet' })
  assert.equal(s.confirmShown('b'), undefined)
  assert.equal(s.counts.value.today, 0)
  s.api.pushAlert({ id: 'b', type: 'helmet', maskedPhoto: 'updated.jpg' })
  s.api.resolve('c')
  s.show()
  s.show()
  s.api.pushAlert({ id: 'a', type: 'helmet', area: '东门' })
  assert.equal(s.show(), undefined)
  assert.deepEqual(s.counts.value, { today: 1, week: 16 })
  s.advance(15000)
  assert.equal(s.id(), 'b')
  assert.equal(s.current.value.maskedPhoto, 'updated.jpg')
  s.show()
  s.advance(15000)
  assert.equal(s.id(), 'd')
  s.advance(15000)
  assert.equal(s.confirmShown('d'), undefined)
  assert.equal(s.current.value.mode, 'routine')
  assert.deepEqual(s.counts.value, { today: 2, week: 17 })
})

test('等待接口、空快照或异常历史记录都不影响常态节目和统计', () => {
  const s = setup()
  const first = s.current.value
  s.api.loadSnapshot([
    { id: 'yesterday', type: 'smoke', occurredAt: s.stamp(-86400000) },
    { id: 1, type: 'intrusion', occurredAt: s.stamp(-1000), status: 'archived' },
    { id: 2, type: 'smoking', occurredAt: s.stamp(-21000), maskedPhoto: 'two.jpg' },
    { id: 'future', type: 'flame', occurredAt: s.stamp(1000) },
    { id: 'bad', type: 'invalid' }, { id: 'empty-date', type: 'helmet', occurredAt: 'x' }, null,
  ])
  assert.equal(s.current.value, first)
  s.api.loadSnapshot([])
  assert.deepEqual(s.counts.value, { today: 0, week: 0 })
  s.advance(15000)
  assert.equal(s.id(), 'reflective')
})

test('轮询补图不重新计时，移除和处置会结束对应事件，不能回滚次数', () => {
  const s = setup()
  const rows = ['a','b','c','d'].map(id => ({ id, type: 'helmet', occurredAt: s.stamp() }))
  s.api.loadSnapshot(rows)
  s.show()
  s.advance(5000)
  rows[0].maskedPhoto = 'a.jpg'
  s.api.loadSnapshot(rows)
  assert.equal(s.current.value.maskedPhoto, 'a.jpg')
  s.advance(10000)
  assert.equal(s.id(), 'b')
  s.show()
  s.api.loadSnapshot(rows.slice(2))
  assert.equal(s.id(), 'c')
  s.api.resolve('c')
  assert.equal(s.id(), 'd')
  s.api.loadSnapshot([])
  assert.equal(s.current.value.mode, 'routine')
  assert.equal(s.counts.value.today, 2)
})

test('消防预警优先，普通事件等待。风险预警和已确认违规的口径可由后端指定', () => {
  const s = setup()
  s.api.pushAlert({ id: 1, type: 'helmet' })
  s.show()
  s.api.pushAlert({ id: 2, type: 'flame' })
  assert.equal(s.show().isViolation, false)
  s.advance(1000)
  s.api.pushAlert({ id: 3, type: 'smoking' })
  s.api.pushAlert({ id: 4, type: 'smoke', isViolation: true })
  s.advance(13999)
  assert.equal(s.id(), '2')
  s.advance(1)
  assert.equal(s.id(), '4')
  s.show()
  s.advance(15000)
  assert.equal(s.id(), '3')
  s.show()
  assert.deepEqual(s.counts.value, { today: 3, week: 3 })
})

test('暂停和手动切换只控制常态轮播，不能阻塞插播，结束时保留原暂停状态', () => {
  const s = setup()
  s.togglePause()
  s.advance(50000)
  assert.equal(s.id(), 'helmet')
  s.step(-1)
  assert.equal(s.id(), 'intrusion')
  s.api.pushAlert({ id: 'a', type: 'intrusion' })
  assert.equal(s.paused.value, false)
  s.step()
  s.togglePause()
  assert.equal(s.id(), 'a')
  s.advance(15000)
  assert.equal(s.id(), 'intrusion')
  assert.equal(s.paused.value, true)
  s.togglePause()
  s.advance(15000)
  assert.equal(s.id(), 'helmet')
})

test('调试可重复触发、自动或手动结束，不写入现场计数，不占用真实事件通道', () => {
  const s = trafficScreen()
  s.simulate('speeding', '东门')
  assert.equal(s.current.value.simulated, true)
  assert.equal(s.current.value.area, '东门')
  assert.deepEqual([s.current.value.speed, s.current.value.limit], [36, 20])
  assert.equal(s.show(), undefined)
  s.show()
  assert.equal(s.simCount.value, 1)
  s.advance(15000)
  assert.equal(s.id(), 'speeding')
  s.simulate('wrong_way', '')
  assert.equal(s.current.value.area, '厂区主干道')
  s.show()
  s.endSimulation()
  assert.equal(s.id(), 'speeding')
  assert.equal(s.simCount.value, 2)
  s.simulate('flame', '厂房')
  s.api.pushAlert({ id: 'real', type: 'speeding' })
  s.simulate('speeding', '')
  s.endSimulation()
  assert.equal(s.id(), 'real')
  assert.deepEqual(s.counts.value, { today: 0, week: 0 })
  s.show()
  assert.deepEqual(s.counts.value, { today: 1, week: 1 })
  assert.equal(s.api.simulate, undefined)
})

test('同一 ID 既能同时修改图片和下方信息，也能单独补图、清图，轮播不重新计时', () => {
  const s = trafficScreen()
  const event = { id: 'c2', type: 'speeding' }
  s.api.loadSnapshot([{ id: 'c1', type: 'wrong_way', occurredAt: s.stamp(-20000) }])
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
  assert.equal(s.current.value.mode, 'routine')
})

test('每类提醒都有对应的行动提示，切换事件、补图和清空提示时保持同步', () => {
  const s = setup()
  const events = Object.keys(kinds).map((type, i) => ({ id: type, type, occurredAt: s.stamp(-1000 * i) }))

  for (const event of events) {
    const display = kinds[event.type].group === 'traffic' ? trafficScreen() : s
    display.api.loadSnapshot([event])
    const item = display.current.value
    assert.equal(item.mode, 'alert')
    assert.equal(item.id, event.id)
    assert.equal(reminderTip(item), kinds[event.type].tip)
    assert.ok(reminderTip(item).trim() && reminderTip(item) !== item.title)
  }
  const first = events[0]
  s.api.loadSnapshot([{ ...first, tip: ' 进场前先系好帽带 ' }])
  s.api.pushAlert({ ...first, maskedPhoto: '/masked/1.jpg' })
  assert.equal(reminderTip(s.current.value), '进场前先系好帽带')
  s.api.pushAlert({ ...first, tip: '' })
  assert.equal(reminderTip(s.current.value), '')
  s.api.loadSnapshot([events[1]])
  assert.equal(reminderTip(s.current.value), kinds[events[1].type].tip)
})

test('按事件和区域选择文案，补传地点时重新匹配，现场下发的提示优先', () => {
  const s = trafficScreen()
  const event = { id: 'gate', type: 'speeding' }
  const tip = () => reminderTip(s.current.value)
  s.api.loadSnapshot([event])
  assert.equal(tip(), kinds.speeding.tip)
  s.api.pushAlert({ ...event, area: '出入口二' })
  assert.equal(tip(), '遵守厂区限速，注意行车安全')
  s.api.pushAlert({ ...event, area: '厂区主干道' })
  assert.equal(tip(), '遵守厂区限速，注意行车安全')
  s.api.pushAlert({ ...event, tip: '请留意过往车辆' })
  s.api.pushAlert({ ...event, area: '出入口一' })
  assert.equal(tip(), '请留意过往车辆')
  s.api.loadSnapshot([{ id: 'parking', type: 'illegal_parking', area: '厂区主干道' }])
  assert.equal(tip(), '请勿占用运输通道和消防车道')
})

test('人员屏按区域匹配闯入与滞留提示', () => {
  const s = setup()
  const tip = () => reminderTip(s.current.value)
  s.api.loadSnapshot([{ id: 'yard', type: 'intrusion', area: '堆场' }])
  assert.match(tip(), /构件/)
  s.api.loadSnapshot([{ id: 'workshop', type: 'intrusion', area: '联合厂房' }])
  assert.doesNotMatch(tip(), /吊起/)
  s.api.loadSnapshot([{ id: 'load', type: 'loitering', area: '装卸区' }])
  assert.match(tip(), /装卸/)
  assert.equal(reminderTip(), kinds.helmet.tip)
})

test('常态素材可独立下发，无视事件字段。四格预览不限制节目数，首格与主画面同步', () => {
  const s = setup()
  const rows = Array.from({ length: 6 }, (_, index) => ({
    id: String(index), type: 'helmet', maskedPhoto: index + '.jpg', maskedVideo: index + '.mp4',
    occurredAt: s.stamp(-index * 20000), area: '东门', speed: 35,
  }))
  const rail = () => {
    assert.equal(s.current.value, s.previews.value[0])
    return s.previews.value.map(item => item.id)
  }
  s.api.setPlaylist(rows)
  assert.ok(!('area' in s.current.value || 'speed' in s.current.value || 'at' in s.current.value))
  assert.deepEqual(rail(), ['0', '1', '2', '3'])
  s.advance(15000)
  assert.deepEqual(rail(), ['1', '2', '3', '4'])
  assert.equal(s.current.value.maskedVideo, '1.mp4')
  s.step(-1)
  s.step(-1)
  assert.deepEqual(rail(), ['5', '0', '1', '2'])
  s.api.pushAlert({ id: 'new', type: 'intrusion' })
  assert.deepEqual(rail(), ['new', '5', '0', '1'])
  s.api.setPlaylist(rows.slice(0, 2))
  assert.deepEqual(rail(), ['new', '0', '1'])
  s.api.resolve('new')
  assert.deepEqual(rail(), ['0', '1'])
  s.advance(15000)
  assert.deepEqual(rail(), ['1', '0'])
  s.api.setPlaylist(rows.slice(0, 1))
  assert.deepEqual(rail(), ['0'])
  s.advance(86400000)
  assert.deepEqual(rail(), ['0'])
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
  assert.equal(s.current.value.mode, 'routine')
})

test('未指定时间点播放短片，指定后截取前后各五秒并限制在录像范围内', () => {
  assert.deepEqual(clipBounds(8), { start: 0, end: 8 })
  assert.deepEqual(clipBounds(120, 28), { start: 23, end: 33 })
  assert.deepEqual(clipBounds(120, 2), { start: 0, end: 7 })
  assert.deepEqual(clipBounds(120, 118), { start: 113, end: 120 })
  assert.equal(clipBounds(10, 11), null)
  assert.equal(clipBounds(0, 0), null)
})

test('北京零点清空插播，不清空安全节目，七天统计按自然日滚动', () => {
  const s = setup('2026-12-31T23:59:59+08:00')
  const last = { id: 1, type: 'helmet', occurredAt: s.stamp() }
  s.api.pushAlert(last)
  s.show()
  s.api.pushAlert({ id: 2, type: 'helmet' })
  assert.equal(s.wakeAt.value, Date.parse(s.stamp(1000)))
  s.advance(1000)
  s.api.pushAlert(last)
  assert.equal(s.current.value.mode, 'routine')
  assert.deepEqual(s.counts.value, { today: 0, week: 1 })
  s.api.pushAlert({ id: 3, type: 'intrusion' })
  s.show()
  s.advance(5 * 86400000)
  assert.deepEqual(s.counts.value, { today: 0, week: 2 })
  s.advance(86400000)
  assert.deepEqual(s.counts.value, { today: 0, week: 1 })
})

test('刷新后同一上屏回执只计一次，存储中不含图片和地点，禁用存储也能播放', () => {
  const memory = new Map()
  const storage = { getItem: k => memory.get(k), setItem: (k, v) => memory.set(k, v) }
  const first = setup(undefined, storage)
  const event = { id: 'a', type: 'intrusion', area: '堆场', maskedPhoto: 'private.jpg' }
  first.api.pushAlert(event)
  first.show()
  assert.doesNotMatch([...memory.values()].join(), /堆场|private/)
  const second = setup(undefined, storage)
  second.api.pushAlert(event)
  assert.equal(second.current.value.mode, 'routine')
  assert.deepEqual(second.counts.value, { today: 1, week: 1 })
  const next = setup('2026-12-22T12:00:00+08:00', storage)
  assert.deepEqual(next.counts.value, { today: 0, week: 1 })
  const denied = () => { throw new Error('不可用') }
  const local = setup(undefined, { getItem: denied, setItem: denied })
  local.api.pushAlert(event)
  local.show()
  assert.equal(local.counts.value.today, 1)
})

test('后端通过本屏已展示时间恢复今日次数，与前六天合并。普通历史抓拍和通知不计数', () => {
  const s = trafficScreen()
  const event = { id: 'a', type: 'wrong_way', occurredAt: s.stamp(-60000), shownAt: s.stamp(-50000), resolved: true }
  const other = { id: 'b', type: 'wrong_way', occurredAt: s.stamp(-50000), notified: true }
  s.api.loadSnapshot([event, event, other], 10)
  assert.equal(s.current.value.mode, 'routine')
  assert.deepEqual(s.counts.value, { today: 1, week: 11 })
  s.api.loadSnapshot([event, other], 10)
  s.api.pushAlert({ id: 'c', type: 'speeding' })
  assert.equal(s.current.value.speed, undefined)
  s.show()
  assert.deepEqual(s.counts.value, { today: 2, week: 12 })
})

test('HTTP 同步独立节目与当日事件，缺失时间的抓拍不会冒充刚发生的事件', async t => {
  const s = setup()
  const timers = new Map()
  let n = 0
  const priorWindow = globalThis.window
  globalThis.window = {
    location: { href: 'http://localhost:5174/' },
    setTimeout(fn, ms) { timers.set(++n, { fn, ms }); return n },
    clearTimeout(id) { timers.delete(id) },
  }
  t.after(() => {
    if (priorWindow) globalThis.window = priorWindow
    else delete globalThis.window
  })
  const body = {
    playlist: [{ id: 'routine-1', type: 'helmet', title: '进场请戴好安全帽' }],
    events: [
      { id: 'missing', type: 'helmet' },
      { id: 'vehicle', type: 'speeding', occurredAt: s.stamp() },
      { id: 'live', type: 'intrusion', occurredAt: s.stamp() },
    ],
    previousSixDays: 7,
  }
  const request = t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => body }))
  const stop = startFeed('/api/test?site=xg', s.api)
  assert.equal(request.mock.calls[0].arguments[0].href, 'http://localhost:5174/api/test?site=xg&screen=personnel')
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(s.id(), 'live')
  assert.equal(s.previews.value[1].id, 'routine-1')
  assert.deepEqual(s.counts.value, { today: 0, week: 7 })
  s.show()
  body.events = []
  const [task] = timers.values()
  assert.equal(task.ms, 5000)
  timers.clear()
  await task.fn()
  assert.equal(s.id(), 'routine-1')
  assert.deepEqual(s.counts.value, { today: 1, week: 8 })
  stop()
  assert.equal(timers.size, 0)
})
