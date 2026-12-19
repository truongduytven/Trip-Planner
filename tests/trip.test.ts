import { test, expect } from 'vitest'
import {
  timeline,
  moveActivity,
  shift,
  demo,
  tripSchema,
  backupSchema,
  validMap,
  mapLinks,
  totals,
  carryOver,
  dates,
} from '../lib/trip'
test('trễ 10 phút, tôn trọng khóa và giữ khoảng cách', () => {
  const a = demo().days[0].items
  expect(timeline(a)[1]).toMatchObject({ arrival: 550, late: 10, overlap: false })
  expect(shift(a, 1)[1].start).toBe('09:00')
  a[1].locked = false
  const preview = shift(a, 1)
  expect(preview.map((x) => x.start)).toEqual(['08:00', '09:10', '10:40', '14:00', '18:10'])
  expect(a[1].start).toBe('09:00')
})
test('chồng giờ và qua đêm', () => {
  const t = demo()
  const a = t.days[0].items
  a[1].start = '08:20'
  expect(timeline(a)[1].overlap).toBe(true)
  a[4].start = '23:50'
  expect(timeline(a)[4].overnight).toBe(true)
  expect(carryOver(t.days, 1)).toBe(80)
  expect(dates('2028-02-28', '2028-03-01')).toHaveLength(3)
})
test('Maps chỉ nhận đúng host và mã hóa tọa độ, tên, địa chỉ', () => {
  for (const url of [
    'https://maps.app.goo.gl.evil.com/1',
    'https://google.com/url?x',
    'javascript:alert(1)',
    'https://maps.google.com@evil.org/maps',
  ])
    expect(validMap(url)).toBe(false)
  const a = demo().days[0].items[0]
  a.maps = 'https://maps.app.goo.gl/abcd'
  a.coords = '11.5, 108.9'
  expect(validMap(a.maps)).toBe(true)
  expect(mapLinks(a).open).toBe(a.maps)
  expect(new URL(mapLinks(a).directions).searchParams.get('destination')).toBe(a.coords)
  const next = { ...a, maps: '', name: 'Cà phê & bánh #1', coords: '' }
  expect(new URL(mapLinks(next, a).directions).searchParams.get('origin')).toBe(a.coords)
  expect(new URL(mapLinks(next).open).searchParams.get('query')).toContain(next.name)
})
test('từ chối bản sao sai và chi phí không nguyên', () => {
  const t = demo()
  expect(backupSchema.parse({ version: 1, trip: t })).toEqual({ version: 1, trip: t })
  expect(totals(t)).toMatchObject({ planned: 2370000, actual: 75000 })
  expect(tripSchema.safeParse({ ...t, budget: 2.5 }).success).toBe(false)
  expect(tripSchema.safeParse({ ...t, days: t.days.slice(1) }).success).toBe(false)
  expect(tripSchema.safeParse({ ...t, groups: [...t.groups, ...t.groups] }).success).toBe(false)
})

test('nhập JSON giữ loại Mua sắm và tính chi phí đúng danh mục', () => {
  const trip = demo()
  const market = trip.days[0].items.find((a) => a.name === 'Chợ Đà Lạt')!
  market.type = 'Mua sắm'
  const imported = backupSchema.parse({ version: 1, trip }).trip
  expect(imported.days[0].items).toContainEqual(market)
  expect(totals(imported).breakdown).toContainEqual({
    category: 'Mua sắm',
    planned: market.cost,
    actual: 0,
  })
})

test('chuyển lên hoặc xuống giữ giờ từng mục và chỉ tính lại cảnh báo', () => {
  const { days } = demo()
  for (const [from, to] of [
    [2, 3],
    [3, 2],
  ]) {
    const items = moveActivity(days, 0, from, 0, to)[0].items
    expect(items.map((a) => a.start)).toEqual(['08:00', '09:00', '14:00', '10:30', '18:00'])
    expect(items[2]).toMatchObject({ locked: true, name: 'Khách sạn Dalat Palace' })
    expect(items[3]).toMatchObject({ locked: false, name: 'Ga Đà Lạt', duration: 55 })
    expect(timeline(items)[3]).toMatchObject({ arrival: 885, late: 255, overlap: true, end: 685 })
    expect(days[0].items[2].start).toBe('10:30')
  }
})
test('đổi chỗ hai mục chưa khóa ở đầu ngày không dời giờ các mục khác', () => {
  const { days } = demo()
  const [breakfast, lunch] = days[0].items
  Object.assign(breakfast, { start: '09:00', duration: 30 })
  Object.assign(lunch, { start: '09:30', duration: 60, travel: 0, locked: false })
  const original = structuredClone(days[0].items)
  const next = moveActivity(days, 0, 1, 0, 0)[0].items
  expect(next).toEqual([original[1], original[0], ...original.slice(2)])
  expect(days[0].items).toEqual(original)
})
test('chuyển ngày giữ nguyên giờ kể cả khi đến sau nửa đêm', () => {
  const { days } = demo()
  days[1].items[2].start = '23:45'
  const next = moveActivity(days, 0, 2, 1, 0)
  expect(next[1].items.at(-1)).toMatchObject({ name: 'Ga Đà Lạt', start: '10:30' })
  expect(next[0].items.map((a) => a.start)).toEqual(['08:00', '09:00', '14:00', '18:00'])
  expect(timeline(next[1].items).at(-1)?.overnight).toBe(true)
  expect(days[0].items).toHaveLength(5)
})
