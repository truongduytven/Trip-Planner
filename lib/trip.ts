import { z } from 'zod'
import { format, addDays, differenceInCalendarDays, parseISO } from 'date-fns'
import { TZDate } from '@date-fns/tz'

export const zone = 'Asia/Ho_Chi_Minh'
export const destinations = [
  { name: 'Đà Lạt', image: '/images/dalat.webp', description: 'Cao nguyên Lâm Viên' },
  { name: 'Hội An', image: '/images/hoian.webp', description: 'Phố cổ bên sông Hoài' },
  { name: 'Ninh Bình', image: '/images/ninhbinh.webp', description: 'Non nước Tràng An' },
  { name: 'Phú Quốc', image: '/images/phuquoc.webp', description: 'Đảo ngọc miền Nam' },
]
export const types = ['Tham quan', 'Ăn uống', 'Di chuyển', 'Nhận phòng', 'Trả phòng', 'Tự do'] as const
export const categories = ['Tham quan', 'Ăn uống', 'Di chuyển', 'Lưu trú', 'Mua sắm', 'Khác'] as const
export const categoryOf = (type: Activity['type']): (typeof categories)[number] => {
  if (type === 'Nhận phòng' || type === 'Trả phòng') return 'Lưu trú'
  if (type === 'Tự do') return 'Khác'
  return type
}
export const today = (tz = zone) => format(new TZDate(Date.now(), tz), 'yyyy-MM-dd')
export const plus = (d: string, n: number) => format(addDays(parseISO(d), n), 'yyyy-MM-dd')
export const fmt = (d: string, pattern = 'dd/MM') => format(parseISO(d), pattern)
export const countDays = (s: string, e: string) => differenceInCalendarDays(parseISO(e), parseISO(s)) + 1
export const dates = (s: string, e: string) =>
  Array.from({ length: Math.min(countDays(s, e), 366) }, (_, i) => plus(s, i))
export const durationLabel = (n: number) => (n === 1 ? 'Trong ngày' : n + ' ngày ' + (n - 1) + ' đêm')
export const money = (n: number) => Math.round(n).toLocaleString('vi-VN') + ' ₫'
export function validMap(link: string) {
  if (!link) return true
  try {
    const u = new URL(link)
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return false
    if (u.hostname === 'maps.app.goo.gl') return u.pathname.length > 1
    if (u.hostname === 'goo.gl') return u.pathname.startsWith('/maps/')
    if (/^maps\.google\.(com|com\.vn|vn)$/.test(u.hostname)) return true
    return /^(www\.)?google\.(com|com\.vn|vn)$/.test(u.hostname) && /^\/maps(\/|$)/.test(u.pathname)
  } catch {
    return false
  }
}
export function validCoord(v: string) {
  const pair = v.split(',').map(Number)
  return (
    !v ||
    (/^[-+]?\d+(\.\d+)?\s*,\s*[-+]?\d+(\.\d+)?$/.test(v) &&
      Math.abs(pair[0]) <= 90 &&
      Math.abs(pair[1]) <= 180)
  )
}
const title = z.string().trim().min(1).max(200)
const amount = z.number().int().min(0).max(99999999999)
const id = z.uuid()
const date = z.iso
  .date()
  .min(10)
  .refine((v) => v >= '1000-01-01')
export const activitySchema = z.object({
  id,
  name: title,
  type: z.enum(types),
  address: z.string().max(500),
  start: z.iso.time({ precision: -1 }),
  duration: z.int().min(1).max(1440),
  travel: z.int().min(0).max(1440),
  cost: amount,
  notes: z.string().max(5000),
  maps: z.string().trim().max(4096).refine(validMap),
  coords: z.string().trim().refine(validCoord),
  locked: z.boolean(),
})
export const tripSchema = z
  .object({
    title,
    destination: title,
    start: date,
    end: date,
    timezone: z
      .string()
      .max(80)
      .refine((v) => {
        try {
          new Intl.DateTimeFormat('vi', { timeZone: v })
          return !!v
        } catch {
          return false
        }
      }),
    people: z.int().min(1).max(10000),
    cover: z
      .string()
      .max(1500000)
      .refine(
        (s) =>
          destinations.some((d) => d.image === s) ||
          /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(s) ||
          z.url({ protocol: /^https$/ }).safeParse(s).success,
      ),
    budget: amount,
    archived: z.boolean(),
    days: z
      .array(z.object({ date, items: z.array(activitySchema).max(250) }))
      .min(1)
      .max(366),
    groups: z
      .array(
        z.object({ id, title, items: z.array(z.object({ id, title, done: z.boolean() })).max(500) }),
      )
      .max(100),
    expenses: z
      .array(
        z.object({
          id,
          title,
          category: z.enum(categories),
          planned: amount,
          actual: amount,
          activityId: id.nullable(),
        }),
      )
      .max(2000),
  })
  .refine((t) => {
    if (
      !t.days.length ||
      countDays(t.start, t.end) !== t.days.length ||
      !t.days.every((d, i) => d.date === plus(t.start, i))
    )
      return false
    const activities = new Set(t.days.flatMap((d) => d.items.map((a) => a.id)))
    const ids = [
      ...t.days.flatMap((d) => d.items),
      ...t.groups,
      ...t.groups.flatMap((g) => g.items),
      ...t.expenses,
    ].map((a) => a.id)
    return (
      ids.length === new Set(ids).size &&
      t.expenses.every((e) => !e.activityId || (activities.has(e.activityId) && !e.planned))
    )
  })
export const backupSchema = z.object({ version: z.literal(1), trip: tripSchema })
export type Activity = z.infer<typeof activitySchema>
export type Plan = z.infer<typeof tripSchema>
export type Trip = Plan & { id: string; revision: number; token: string | null }
export type TripSummary = Pick<
  Trip,
  'id' | 'title' | 'destination' | 'start' | 'end' | 'timezone' | 'people' | 'cover' | 'archived'
>
export type Header = Omit<Plan, 'days' | 'groups' | 'expenses'>
export function template(overnight: boolean) {
  const groups = [
    ['Giấy tờ & tiền bạc', 'Căn cước', 'Tiền mặt và thẻ'],
    ['Đồ dùng cá nhân', 'Điện thoại và sạc', 'Kem chống nắng', 'Bình nước'],
  ]
  if (overnight) groups.push(['Qua đêm', 'Quần áo thay', 'Đồ vệ sinh cá nhân', 'Xác nhận đặt phòng'])
  return groups.map(([title, ...items]) => ({
    title,
    id: crypto.randomUUID(),
    items: items.map((title) => ({ title, done: false, id: crypto.randomUUID() })),
  }))
}
export function makePlan(h: Header): Plan {
  return {
    ...h,
    groups: template(h.start !== h.end),
    days: dates(h.start, h.end).map((date) => ({ date, items: [] })),
    expenses: [],
  }
}
export function emptyActivity(): Activity {
  return {
    id: crypto.randomUUID(),
    type: 'Tham quan',
    name: '',
    address: '',
    start: '08:00',
    duration: 60,
    travel: 0,
    cost: 0,
    notes: '',
    maps: '',
    coords: '',
    locked: false,
  }
}
export function demo(): Plan {
  const start = plus(today(), 7)
  const t = makePlan({
    title: 'Đà Lạt mùa sương',
    destination: 'Đà Lạt',
    start,
    end: plus(start, 1),
    timezone: zone,
    people: 2,
    cover: destinations[0].image,
    budget: 3500000,
    archived: false,
  })
  function add(
    day: number,
    name: string,
    address: string,
    type: Activity['type'],
    time: string,
    duration: number,
    travel: number,
    cost: number,
    locked = false,
  ) {
    t.days[day].items.push({
      ...emptyActivity(),
      name,
      address,
      type,
      start: time,
      duration,
      travel,
      cost,
      locked,
      maps:
        'https://www.google.com/maps/search/?' +
        new URLSearchParams({ api: '1', query: name + ', ' + address }),
    })
  }
  add(0, 'Bánh mì xíu mại Hoàng Diệu', '26 Hoàng Diệu, Đà Lạt', 'Ăn uống', '08:00', 45, 0, 80000)
  add(0, 'Túi Mơ To', '116 Hùng Vương, Đà Lạt', 'Ăn uống', '09:00', 60, 25, 140000, true)
  add(0, 'Ga Đà Lạt', '1 Quang Trung, Đà Lạt', 'Tham quan', '10:30', 55, 15, 100000)
  add(0, 'Khách sạn Dalat Palace', '2 Trần Phú, Đà Lạt', 'Nhận phòng', '14:00', 30, 15, 1500000, true)
  add(0, 'Chợ Đà Lạt', 'Nguyễn Thị Minh Khai, Đà Lạt', 'Ăn uống', '18:00', 90, 10, 350000)
  add(1, 'Hồ Xuân Hương', 'Đà Lạt, Lâm Đồng', 'Tham quan', '07:30', 65, 0, 0)
  add(1, 'Vườn hoa thành phố Đà Lạt', 'Trần Quốc Toản, Đà Lạt', 'Tham quan', '09:00', 75, 10, 200000)
  add(1, 'Khách sạn Dalat Palace', '2 Trần Phú, Đà Lạt', 'Trả phòng', '11:30', 20, 15, 0, true)
  t.days[0].items[0].notes = 'Gọi thêm một phần bánh mì nóng.'
  t.groups[0].items[0].done = true
  t.expenses.push({
    id: crypto.randomUUID(),
    title: 'Ăn sáng',
    category: 'Ăn uống',
    planned: 0,
    actual: 75000,
    activityId: t.days[0].items[0].id,
  })
  return t
}
export const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3))
export const clock = (m: number) =>
  [Math.floor(m / 60) % 24, m % 60].map((n) => String(n).padStart(2, '0')).join(':')
export const hour = (m: number) => clock(m) + (m >= 1440 ? ' (+' + Math.floor(m / 1440) + ')' : '')
// Keep booked times separate from the earliest feasible arrival and departure.
export function timeline(items: Activity[], carry = 0) {
  let finish = carry
  return items.map((a, i) => {
    const start = minutes(a.start),
      arrival = i || finish ? finish + a.travel : start
    const late = Math.max(0, arrival - start),
      overlap = start < finish,
      end = start + a.duration
    finish = Math.max(start, arrival) + a.duration
    return { arrival, late, overlap, end, finish, overnight: finish >= 1440 }
  })
}
export function carryOver(days: Plan['days'], index: number) {
  let carry = 0
  for (const d of days.slice(0, index))
    carry = Math.max(0, (timeline(d.items, carry).at(-1)?.finish ?? carry) - 1440)
  return carry
}

// Only the reordered span gets new time slots. Preserve later breaks where possible.
export function moveActivity(
  original: Plan['days'],
  source: number,
  from: number,
  target: number,
  to: number,
) {
  const days = original.map((day, i) =>
    i === source || i === target ? { ...day, items: day.items.slice() } : day,
  )
  const [moved] = days[source].items.splice(from, 1)
  const dest = days[target].items
  const position = target === source ? to : dest.length
  dest.splice(position, 0, moved)

  for (const day of [...new Set([source, target])].sort((a, b) => a - b)) {
    const items = days[day].items
    const first = source === target ? Math.min(from, to) : day === source ? from : position
    const last = source === target ? Math.max(from, to) : day === source ? first - 1 : position
    const carry = carryOver(days, day)
    let finish = timeline(items.slice(0, first), carry).at(-1)?.finish ?? carry
    for (let i = first; i < items.length; i++) {
      const item = items[i]
      const booked = minutes(item.start)
      const arrival = i || finish ? finish + item.travel : 0
      let start = booked
      if (!item.locked) {
        const slot = i === 0 ? minutes(original[day].items[0]?.start ?? item.start) : arrival
        start = Math.max(arrival, i <= last ? slot : booked)
        if (start >= 1440) {
          throw Error('Giờ bắt đầu vượt qua nửa đêm. Hãy chuyển hoạt động sang ngày khác.')
        }
        if (start !== booked) items[i] = { ...item, start: clock(start) }
      }
      finish = Math.max(start, arrival) + item.duration
    }
  }
  return days
}

// Only the preview changes. Locked starts stay fixed even when arrival is late.
export function shift(items: Activity[], from: number, carry = 0) {
  let offset = 0,
    finish = carry
  return items.map((a, i) => {
    const original = minutes(a.start)
    const arrival = i || finish ? finish + a.travel : original
    if (i >= from && !a.locked) offset = Math.max(offset, arrival - original)
    const start = original + (i >= from && !a.locked ? offset : 0)
    if (start >= 1440) throw Error('Giờ bắt đầu vượt qua nửa đêm. Hãy chuyển hoạt động sang ngày khác.')
    finish = Math.max(start, arrival) + a.duration
    return { ...a, start: clock(start) }
  })
}
export function mapLinks(a: Activity, prev?: Activity) {
  const q = (place: Activity) => place.coords || [place.name, place.address].filter(Boolean).join(', ')
  const destination = q(a),
    base = 'https://www.google.com/maps/'
  return {
    open: a.maps || base + 'search/?' + new URLSearchParams({ api: '1', query: destination }),
    directions:
      base +
      'dir/?' +
      new URLSearchParams({ api: '1', destination, ...(prev ? { origin: q(prev) } : {}) }),
  }
}
export function totals(t: Plan) {
  const items = t.days.flatMap((d) => d.items)
  const breakdown = categories.map((category) => {
    const lines = t.expenses.filter((e) => e.category === category)
    return {
      category,
      planned:
        items.filter((a) => categoryOf(a.type) === category).reduce((s, a) => s + a.cost, 0) +
        lines.reduce((s, e) => s + e.planned, 0),
      actual: lines.reduce((s, e) => s + e.actual, 0),
    }
  })
  return {
    breakdown,
    planned: breakdown.reduce((s, r) => s + r.planned, 0),
    actual: breakdown.reduce((s, r) => s + r.actual, 0),
  }
}
