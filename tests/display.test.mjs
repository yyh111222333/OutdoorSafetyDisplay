import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { clipBounds } from '../src/clip.ts'
import { debugPhotos, displayKey, kinds, reminderTip, selectScreen } from '../src/alerts.ts'
import { captureDate, clockTime } from '../src/time.ts'
import { readPosters } from '../scripts/posters.ts'
import { useDisplay } from '../src/useDisplay.ts'
import { startFeed } from '../src/feed.ts'

const slideCount = 14

function setup(start = '2026-12-21T13:30:00+08:00', storage, screen = 'personnel', count = slideCount) {
  let now = Date.parse(start)
  const display = useDisplay(() => now, storage, screen, false, count)
  return {
    ...display,
    advance(ms) { now += ms; display.tick() },
    stamp(offset = 0) { return new Date(now + offset).toISOString() },
    id() { return display.active.value.id },
    show() { return display.confirmShown(display.active.value.id) },
  }
}

const trafficScreen = storage => setup(undefined, storage, 'traffic')

test('两屏轮播同一套宣传图，每页 10 秒，整轮只展示一次品牌页', () => {
  assert.equal(selectScreen(''), 'personnel')
  assert.equal(selectScreen('?screen=traffic'), 'traffic')
  assert.equal(selectScreen('?screen=personnel', 'traffic'), 'personnel')
  assert.equal(selectScreen('?screen=bad', 'traffic'), 'traffic')
  for (const s of [setup(), trafficScreen()]) {
    for (let round = 0; round < 2; round++) {
      assert.equal(s.page.value, 'standby')
      s.advance(9999)
      assert.equal(s.page.value, 'standby')
      s.advance(1)
      for (let i = 1; i <= slideCount; i++) {
        assert.equal(s.page.value, 'poster')
        assert.equal(s.number.value, i)
        assert.equal(s.active.value, undefined)
        assert.equal(s.confirmShown('helmet'), undefined)
        assert.equal(s.wakeAt.value, Date.parse(s.stamp(10000)))
        s.advance(10000)
      }
    }
    assert.equal(s.page.value, 'standby')
    assert.deepEqual(s.counts.value, { today: 0, week: 0 })
  }
})

test('按文件名自然排序，识别中英文和大小写扩展名，跳过隐藏文件、目录和非图片', () => {
  const folder = mkdtempSync(join(tmpdir(), 'outdoor-posters-'))
  const files = ['10-禁烟.JPG', '2-安全帽.webp', '1-反光衣 #1.png', '15-增补.jpeg', '说明.txt', '.隐藏.jpg']
  const nested = join(folder, '子目录.png')
  mkdirSync(nested)
  try {
    assert.deepEqual(readPosters(folder), [])
    for (const name of files) writeFileSync(join(folder, name), '')
    const urls = readPosters(folder)
    assert.ok(urls.every(url => /^\.\/posters\/[^?#]+\?v=\d+$/.test(url)))
    assert.deepEqual(urls.map(url => decodeURIComponent(url.split('?')[0].split('/').pop())),
      [files[2], files[1], files[0], files[3]])
  } finally {
    for (const name of files) unlinkSync(join(folder, name))
    rmdirSync(nested)
    rmdirSync(folder)
  }
})

test('增补一张自动延长 10 秒，清空后保留品牌页和现场预警', () => {
  const added = setup(undefined, undefined, 'personnel', slideCount + 1)
  added.advance((slideCount + 1) * 10000)
  assert.equal(added.number.value, slideCount + 1)
  added.advance(9999)
  assert.equal(added.page.value, 'poster')
  added.advance(1)
  assert.equal(added.page.value, 'standby')

  const empty = setup(undefined, undefined, 'traffic', 0)
  empty.advance(10000)
  empty.selectPage(1)
  assert.equal(empty.page.value, 'standby')
  empty.api.pushAlert({ id: 'live', type: 'helmet' })
  assert.equal(empty.page.value, 'alert')
  empty.advance(15000)
  assert.equal(empty.page.value, 'standby')
})

test('两屏共用人员和车辆预警。显式指定目标时遵守发布范围，回执按终端保存', () => {
  const memory = new Map()
  const storage = { getItem: k => memory.get(k), setItem: (k, v) => memory.set(k, v) }
  const people = setup(undefined, storage)
  const vehicles = trafficScreen(storage)
  const items = [{ id: 'p', type: 'reflective' }, { id: 'v', type: 'wrong_way' }]
  const history = { id: 'history', type: 'smoking', occurredAt: people.stamp(-20000), shownAt: people.stamp(-10000) }
  for (const s of [people, vehicles]) {
    s.api.loadSnapshot([history], { personnel: 3, traffic: 9 }, items)
    s.api.pushAlert({ id: 'mismatch', type: 'helmet', screen: s === people ? 'traffic' : 'personnel' })
    assert.equal(s.page.value, 'standby')
    s.advance(20000)
    assert.equal(s.number.value, 2)
    assert.equal(s.page.value, 'poster')
    for (const type of ['illegal_parking', 'intrusion']) {
      s.api.pushAlert({ id: type, type })
      assert.equal(s.active.value.type, type)
      assert.equal(s.show().screen, s.api.screen)
      s.advance(15000)
      assert.equal(s.number.value, 2)
      assert.equal(s.page.value, 'poster')
    }
  }
  assert.deepEqual(people.counts.value, { today: 3, week: 6 })
  assert.deepEqual(vehicles.counts.value, { today: 3, week: 12 })
  assert.equal(setup(undefined, storage).counts.value.today, 3)
  assert.equal(trafficScreen(storage).counts.value.today, 3)
})

test('消防事件默认两屏优先，指定屏别时只打断目标屏', () => {
  const a = setup(), b = trafficScreen()
  for (const s of [a, b]) s.api.pushAlert({ id: 'fire1', type: 'smoke', screen: 'traffic' })
  assert.equal(a.page.value, 'standby')
  assert.equal(b.id(), 'fire1')
  b.api.resolve('fire1')
  for (const s of [a, b]) {
    s.api.pushAlert({ id: 'fire2', type: 'flame' })
    assert.equal(s.id(), 'fire2')
    assert.equal(s.show().isViolation, false)
  }
})

test('连续插播每条显示 15 秒，同一条补图不重置时间，队列结束后单机预览从原页断点继续', () => {
  const s = setup()
  s.advance(16000)
  s.api.pushAlert({ id: 'a', type: 'helmet' })
  const end = Date.parse(s.stamp(15000))
  s.advance(5000)
  s.api.pushAlert({ id: 'a', type: 'helmet', maskedPhoto: 'ppe.jpg' })
  s.api.pushAlert({ id: 'b', type: 'speeding' })
  assert.equal(s.wakeAt.value, end)
  assert.equal(s.page.value, 'alert')
  s.advance(9999)
  assert.equal(s.id(), 'a')
  s.advance(1)
  assert.equal(s.id(), 'b')
  assert.equal(s.wakeAt.value, end + 15000)
  s.advance(15000)
  assert.equal(s.page.value, 'poster')
  assert.equal(s.active.value, undefined)
  assert.equal(s.number.value, 1)
  assert.equal(s.elapsed.value, 6000)
  assert.equal(s.wakeAt.value, end + 19000)
  s.advance(4000)
  assert.equal(s.number.value, 2)
})

test('抓拍年月日和时分秒使用同一北京时间，跨年时同步进位', () => {
  const before = Date.parse('2026-12-31T15:59:59Z')
  const stamp = at => captureDate(at) + ' ' + clockTime(at)
  assert.equal(stamp(before), '2026年12月31日 23:59:59')
  assert.equal(stamp(before + 1000), '2027年01月01日 00:00:00')
})

test('固定终端按时钟同步，错时开机、单屏插播或休眠不会错开后续轮播', () => {
  let now = Date.parse('2026-12-23T09:00:00+08:00')
  const a = useDisplay(() => now, undefined, 'personnel', true, slideCount)
  now += 28423
  const b = useDisplay(() => now, undefined, 'traffic', true, slideCount)
  a.tick()
  assert.equal(a.number.value, 2)
  assert.equal(a.number.value, b.number.value)
  assert.equal(b.elapsed.value, 8423)
  assert.equal(a.wakeAt.value, b.wakeAt.value)
  a.api.pushAlert({ id: 'a', type: 'smoking' })
  now += 15000
  a.tick()
  b.tick()
  assert.equal(a.number.value, 4)
  assert.equal(a.number.value, b.number.value)
  assert.equal(a.wakeAt.value, b.wakeAt.value)
  a.simulate('flame', '')
  now += 601000
  for (const display of [a, b]) {
    display.tick()
    assert.equal(display.page.value, 'poster')
    assert.equal(display.number.value, 4)
    assert.equal(display.active.value, undefined)
  }
  assert.equal(a.wakeAt.value, b.wakeAt.value)
})

test('宣传页暂停、前后翻页、校时均不干扰预警，退出后保持暂停状态', () => {
  const s = setup()
  s.selectPage(-1)
  assert.equal(s.number.value, slideCount)
  s.selectPage(s.number.value + 1)
  assert.equal(s.page.value, 'standby')
  s.selectPage(1)
  s.advance(3200)
  s.togglePause()
  s.advance((slideCount + 1) * 10000)
  assert.equal(s.number.value, 1)
  s.api.pushAlert({ id: 'live', type: 'flame' })
  s.selectPage(2)
  s.syncClock()
  s.togglePause()
  assert.equal(s.id(), 'live')
  assert.equal(s.paused.value, false)
  s.advance(15000)
  assert.equal(s.paused.value, true)
  assert.equal(s.number.value, 1)
  s.togglePause()
  s.advance(6799)
  assert.equal(s.number.value, 1)
  s.advance(1)
  assert.equal(s.number.value, 2)
  s.selectPage(4)
  s.syncClock()
  assert.equal(s.number.value, 2)
  assert.equal(s.elapsed.value, 5000)
})

test('调试样图只在手动预览时使用，恢复轮播后不发回执、不自动播放', () => {
  const s = setup()
  for (const [type, url] of Object.entries(debugPhotos)) {
    const name = url.split('?')[0]
    assert.equal(readFileSync('public/' + name).toString('ascii', 8, 12), 'WEBP')
    const prior = s.number.value
    s.simulate(type, '', url)
    assert.equal(s.active.value.maskedPhoto, url)
    assert.equal(s.show(), undefined)
    s.advance(15000)
    assert.equal(s.number.value, prior)
    assert.equal(s.active.value, undefined)
    s.advance(10000)
    assert.equal(s.active.value, undefined)
  }
  assert.deepEqual(s.counts.value, { today: 0, week: 0 })
})

test('现场插播与缺省调试不借用样图，撤回后直接返回待机', () => {
  for (const [screen, type] of [['personnel', 'helmet'], ['traffic', 'collision']]) {
    const s = setup(undefined, undefined, screen)
    s.simulate(type, '')
    assert.equal(s.active.value.maskedPhoto, undefined)
    assert.equal(s.active.value.maskedThumbnail, undefined)
    s.endSimulation()
    assert.equal(s.page.value, 'standby')
    s.api.pushAlert({ id: type, type })
    assert.equal(s.active.value.maskedPhoto, undefined)
    s.api.pushAlert({ id: type, type, maskedPhoto: 'live.webp' })
    assert.equal(s.active.value.maskedPhoto, 'live.webp')
    s.api.resolve(type)
    assert.equal(s.page.value, 'standby')
  }
})

test('同名现场事件和调试使用独立画面。调试样图绝不带入真实事件', () => {
  const s = setup()
  assert.equal(s.page.value, 'standby')
  s.simulate('reflective', '', 'demo.webp')
  assert.equal(displayKey(s.active.value), 'debug:debug-1')
  assert.equal(s.active.value.maskedPhoto, 'demo.webp')
  s.api.pushAlert({ id: 'debug-1', type: 'reflective' })
  assert.equal(displayKey(s.active.value), 'alert:debug-1')
  assert.equal(s.active.value.maskedPhoto, undefined)
  s.api.resolve('debug-1')
  assert.equal(s.page.value, 'standby')
})

test('识别框只接受有效比例和视频时间范围，同 ID 补传或清空不重新插播', () => {
  const s = setup()
  const e = { id: 'capture', type: 'reflective' }
  const box = { x: .4, y: .1, width: .2, height: .6, start: 2, end: 5 }
  s.api.pushAlert({ ...e, boxes: [null, box, { ...box, x: -.1 }, { ...box, height: 1 },
    { ...box, end: 1 }, { ...box, width: NaN }, { ...box, label: 7 }] })
  const deadline = s.wakeAt.value
  s.advance(2100)
  assert.deepEqual(s.active.value.boxes, [box])
  s.api.pushAlert({ ...e, maskedVideo: '/v/clip.mp4' })
  assert.deepEqual(s.active.value.boxes, [box])
  s.api.pushAlert({ ...e, boxes: null })
  assert.deepEqual(s.active.value.boxes, [])
  assert.equal(s.wakeAt.value, deadline)
})

test('真实事件结束后继续播放宣传页，不循环旧事件', () => {
  const s = trafficScreen()
  s.advance(15000)
  s.advance(13000)
  s.api.pushAlert({ id: 1, type: 'speeding', area: '出入口二', speed: 36, limit: 20 })
  assert.equal(s.id(), '1')
  assert.equal(s.active.value.mode, 'alert')
  assert.equal(s.active.value.area, '出入口二')
  assert.deepEqual(s.counts.value, { today: 0, week: 0 })
  assert.deepEqual(s.show(), { screen: 'traffic', id: '1', type: 'speeding', isViolation: true, shownAt: s.stamp() })
  s.advance(14999)
  assert.equal(s.id(), '1')
  s.advance(1)
  assert.equal(s.page.value, 'poster')
  s.api.pushAlert({ id: '1', type: 'speeding', maskedPhoto: 'late.jpg' })
  assert.equal(s.page.value, 'poster')
  assert.equal(s.number.value, 2)
  s.advance(2000)
  assert.equal(s.number.value, 3)
  assert.equal(s.active.value, undefined)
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
  assert.equal(s.active.value.maskedPhoto, 'updated.jpg')
  s.show()
  s.advance(15000)
  assert.equal(s.id(), 'd')
  s.advance(15000)
  assert.equal(s.confirmShown('d'), undefined)
  assert.equal(s.page.value, 'standby')
  assert.deepEqual(s.counts.value, { today: 2, week: 17 })
})

test('等待接口、空快照或异常历史记录都不影响轮播和统计', () => {
  const s = setup()
  const first = s.active.value
  s.api.loadSnapshot([
    { id: 'yesterday', type: 'smoke', occurredAt: s.stamp(-86400000) },
    { id: 1, type: 'intrusion', occurredAt: s.stamp(-1000), status: 'archived' },
    { id: 2, type: 'smoking', occurredAt: s.stamp(-21000), maskedPhoto: 'two.jpg' },
    { id: 'future', type: 'flame', occurredAt: s.stamp(1000) },
    { id: 'bad', type: 'invalid' }, { id: 'empty-date', type: 'helmet', occurredAt: 'x' }, null,
  ])
  assert.equal(s.active.value, first)
  s.api.loadSnapshot([])
  assert.deepEqual(s.counts.value, { today: 0, week: 0 })
  s.advance(15000)
  assert.equal(s.page.value, 'poster')
})

test('轮询补图不重新计时，移除和处置会结束对应事件，不能回滚次数', () => {
  const s = setup()
  const rows = ['a','b','c','d'].map(id => ({ id, type: 'helmet', occurredAt: s.stamp() }))
  s.api.loadSnapshot(rows)
  s.show()
  s.advance(5000)
  rows[0].maskedPhoto = 'a.jpg'
  s.api.loadSnapshot(rows)
  assert.equal(s.active.value.maskedPhoto, 'a.jpg')
  s.advance(10000)
  assert.equal(s.id(), 'b')
  s.show()
  s.api.loadSnapshot(rows.slice(2))
  assert.equal(s.id(), 'c')
  s.api.resolve('c')
  assert.equal(s.id(), 'd')
  s.api.loadSnapshot([])
  assert.equal(s.page.value, 'standby')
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

test('新事件在最后一张宣传图播放时立即插入，撤回队首时直接展示下一条', () => {
  const s = setup()
  s.advance(slideCount * 10000)
  assert.equal(s.page.value, 'poster')
  assert.equal(s.number.value, slideCount)
  s.api.pushAlert({ id: 'a', type: 'intrusion' })
  s.api.pushAlert({ id: 'b', type: 'helmet' })
  assert.equal(s.id(), 'a')
  s.advance(4000)
  s.api.resolve('a')
  assert.equal(s.id(), 'b')
  s.advance(14999)
  assert.equal(s.page.value, 'alert')
  s.advance(1)
  assert.equal(s.page.value, 'poster')
  assert.equal(s.number.value, slideCount)
})

test('调试可重复触发、自动或手动结束，不写入现场计数，不占用真实事件通道', () => {
  const s = trafficScreen()
  s.simulate('speeding', '东门')
  assert.equal(s.active.value.simulated, true)
  assert.equal(s.active.value.area, '东门')
  assert.deepEqual([s.active.value.speed, s.active.value.limit], [36, 20])
  assert.equal(s.show(), undefined)
  s.show()
  assert.equal(s.simCount.value, 1)
  s.advance(15000)
  assert.equal(s.page.value, 'standby')
  s.simulate('wrong_way', '')
  assert.equal(s.active.value.area, '厂区主干道')
  s.show()
  s.endSimulation()
  assert.equal(s.page.value, 'standby')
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

test('同一 ID 既能同时修改图片和左栏信息，也能单独补图、清图，插播不重新计时', () => {
  const s = trafficScreen()
  const event = { id: 'c2', type: 'speeding' }
  s.api.loadSnapshot([{ id: 'c1', type: 'wrong_way', occurredAt: s.stamp(-20000) }])
  s.api.pushAlert({ ...event, speed: 36, limit: 20 })
  const at = s.stamp(-500)
  s.advance(5000)
  s.api.pushAlert({ ...event, title: '请注意限速', area: '东门', occurredAt: at,
    speed: 33, maskedPhoto: '/masked/2.jpg' })
  assert.equal(s.active.value.maskedPhoto, '/masked/2.jpg')
  s.api.pushAlert({ ...event, maskedPhoto: '/masked/3.jpg' })
  const item = s.active.value
  assert.equal(item.maskedPhoto, '/masked/3.jpg')
  assert.equal(item.title, '请注意限速')
  assert.equal(item.area, '东门')
  assert.equal(item.at, Date.parse(at))
  assert.deepEqual([item.speed, item.limit], [33, 20])
  s.api.pushAlert({ ...event, maskedPhoto: null, title: '' })
  assert.equal(s.active.value.maskedPhoto, undefined)
  assert.equal(s.active.value.title, '请减速慢行')
  s.advance(10000)
  assert.equal(s.page.value, 'standby')
})

test('每类提醒都有对应的行动提示，切换事件、补图和清空提示时保持同步', () => {
  const s = setup()
  const events = Object.keys(kinds).map((type, i) => ({ id: type, type, occurredAt: s.stamp(-1000 * i) }))

  for (const event of events) {
    const display = kinds[event.type].group === 'traffic' ? trafficScreen() : s
    display.api.loadSnapshot([event])
    const item = display.active.value
    assert.equal(item.mode, 'alert')
    assert.equal(item.id, event.id)
    assert.equal(reminderTip(item), kinds[event.type].tip)
    assert.ok(reminderTip(item).trim() && reminderTip(item) !== item.title)
  }
  const first = events[0]
  s.api.loadSnapshot([{ ...first, tip: ' 进场前先系好帽带 ' }])
  s.api.pushAlert({ ...first, maskedPhoto: '/masked/1.jpg' })
  assert.equal(reminderTip(s.active.value), '进场前先系好帽带')
  s.api.pushAlert({ ...first, tip: '' })
  assert.equal(reminderTip(s.active.value), '')
  s.api.loadSnapshot([events[1]])
  assert.equal(reminderTip(s.active.value), kinds[events[1].type].tip)
})

test('按事件和区域选择文案，补传地点时重新匹配，现场下发的提示优先', () => {
  const s = trafficScreen()
  const event = { id: 'gate', type: 'speeding' }
  const tip = () => reminderTip(s.active.value)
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
  const tip = () => reminderTip(s.active.value)
  s.api.loadSnapshot([{ id: 'yard', type: 'intrusion', area: '堆场' }])
  assert.match(tip(), /构件/)
  s.api.loadSnapshot([{ id: 'workshop', type: 'intrusion', area: '联合厂房' }])
  assert.doesNotMatch(tip(), /吊起/)
  s.api.loadSnapshot([{ id: 'load', type: 'loitering', area: '装卸区' }])
  assert.match(tip(), /装卸/)
  assert.equal(reminderTip(), kinds.helmet.tip)
})

test('旧版宿主下发节目单、空快照或更新节目都无法恢复案例页', () => {
  const s = setup()
  const rows = [{ id: 'old', type: 'helmet', maskedPhoto: 'old.jpg', maskedVideo: 'old.mp4' }]
  s.api.setPlaylist(rows)
  s.advance(10000)
  assert.equal(s.number.value, 1)
  s.api.loadSnapshot([], 2, rows)
  s.advance(20000)
  assert.equal(s.active.value, undefined)
  s.api.pushAlert({ id: 'new', type: 'intrusion' })
  s.api.setPlaylist(rows)
  assert.equal(s.id(), 'new')
  s.api.resolve('new')
  s.advance(10000)
  assert.equal(s.page.value, 'poster')
  assert.equal(s.number.value, 4)
  assert.equal(s.active.value, undefined)
})

test('按同一事件补传缩略图、视频与时间点，保留抓拍和插播进度', () => {
  const s = setup()
  const event = { id: 10, type: 'helmet' }
  s.api.loadSnapshot([{ ...event, maskedPhoto: 'full.jpg' }, { id: 11, type: 'smoking', occurredAt: s.stamp(-20000) }])
  s.advance(5000)
  s.api.pushAlert({ ...event, maskedVideo: ' clip.mp4 ', maskedThumbnail: 'thumb.jpg', eventOffsetSeconds: 12 })
  assert.equal(s.active.value.maskedPhoto, 'full.jpg')
  assert.equal(s.active.value.maskedVideo, 'clip.mp4')
  assert.equal(s.active.value.eventOffsetSeconds, 12)
  assert.equal(s.active.value.maskedThumbnail, 'thumb.jpg')
  s.api.pushAlert({ ...event, maskedVideo: null, eventOffsetSeconds: null })
  assert.equal(s.active.value.maskedVideo, undefined)
  assert.equal(s.active.value.eventOffsetSeconds, undefined)
  s.advance(10000)
  assert.equal(s.page.value, 'standby')
})

test('未指定时间点播放短片，指定后截取前后各五秒并限制在录像范围内', () => {
  assert.deepEqual(clipBounds(8), { start: 0, end: 8 })
  assert.deepEqual(clipBounds(120, 28), { start: 23, end: 33 })
  assert.deepEqual(clipBounds(120, 2), { start: 0, end: 7 })
  assert.deepEqual(clipBounds(120, 118), { start: 113, end: 120 })
  assert.equal(clipBounds(10, 11), null)
  assert.equal(clipBounds(0, 0), null)
})

test('北京零点清空插播，恢复待机，七天统计按自然日滚动', () => {
  const s = setup('2026-12-31T23:59:59+08:00')
  const last = { id: 1, type: 'helmet', occurredAt: s.stamp() }
  s.api.pushAlert(last)
  s.show()
  s.api.pushAlert({ id: 2, type: 'helmet' })
  assert.equal(s.wakeAt.value, Date.parse(s.stamp(1000)))
  s.advance(1000)
  s.api.pushAlert(last)
  assert.equal(s.page.value, 'standby')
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
  assert.equal(second.page.value, 'standby')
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
  assert.equal(s.page.value, 'standby')
  assert.deepEqual(s.counts.value, { today: 1, week: 11 })
  s.api.loadSnapshot([event, other], 10)
  s.api.pushAlert({ id: 'c', type: 'speeding' })
  assert.equal(s.active.value.speed, undefined)
  s.show()
  assert.deepEqual(s.counts.value, { today: 2, week: 12 })
})

test('HTTP 只同步当日事件并忽略旧节目单，缺失时间的抓拍不会冒充刚发生的事件', async t => {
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
  assert.equal(request.mock.calls[0].arguments[0].href, 'http://localhost:5174/api/test?site=xg')
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(s.id(), 'vehicle')
  assert.deepEqual(s.counts.value, { today: 0, week: 7 })
  s.show()
  body.events = []
  const [task] = timers.values()
  assert.equal(task.ms, 5000)
  timers.clear()
  await task.fn()
  assert.equal(s.page.value, 'standby')
  s.advance(10000)
  assert.equal(s.active.value, undefined)
  assert.deepEqual(s.counts.value, { today: 1, week: 8 })
  stop()
  assert.equal(timers.size, 0)
})
