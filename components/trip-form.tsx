import { SelectField, TimezoneField } from './fields'
import { useState } from 'react'
import { Check, ImagePlus } from 'lucide-react'
import {
  destinations,
  today,
  zone,
  plus,
  countDays,
  dates,
  fmt,
  durationLabel,
  makePlan,
  tripSchema,
  type Trip,
  type Header,
} from '@/lib/trip'
import { Modal, Actions, type Close } from './ui'
import type { Planner } from '@/lib/client'

async function compress(file: File) {
  const img = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 1440 / Math.max(img.width, img.height))
  canvas.width = img.width * scale
  canvas.height = img.height * scale
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
  img.close()
  return canvas.toDataURL('image/webp', 0.78)
}
export default function TripForm({
  p,
  close,
  trip,
  place,
}: {
  p: Planner
  close: Close
  trip?: Trip
  place?: (typeof destinations)[number]
}) {
  const [h, set] = useState<Header>(
    trip ?? {
      title: place ? 'Khám phá ' + place.name : '',
      destination: place?.name ?? '',
      cover: place?.image ?? destinations[0].image,
      start: today(),
      end: today(),
      people: 1,
      timezone: zone,
      budget: 0,
      archived: false,
    },
  )
  const [length, setLength] = useState(trip && trip.days.length > 4 ? 0 : trip?.days.length || 1)
  const [error, warn] = useState(''),
    [loading, setLoading] = useState(false)
  const [resolve, setResolve] = useState<Record<string, string>>({})
  const range = countDays(h.start, h.end),
    valid = range > 0 && range <= 366
  const list = valid ? dates(h.start, h.end) : []
  const outside = trip?.days.filter((d) => !list.includes(d.date) && d.items.length) ?? []
  const update = (patch: Partial<Header>) => set({ ...h, ...patch })
  async function submit() {
    if (!valid) return warn('Vui lòng chọn từ 1 đến 366 ngày liên tiếp.')
    if (!tripSchema.safeParse(makePlan(h)).success)
      return warn('Kiểm tra lại nội dung, múi giờ và ảnh bìa (URL cần dùng HTTPS).')
    if (!trip) {
      if (await p.create(makePlan(h))) close()
      return
    }
    const resolutions: Record<string, string> = {}
    for (const day of outside)
      for (const item of day.items) {
        const target = resolve[item.id]
        if (target !== 'delete' && !list.includes(target))
          return warn('Chọn ngày chuyển đến hoặc xóa cho từng hoạt động bên dưới.')
        resolutions[item.id] = target
      }
    const fields = [
      'title',
      'destination',
      'start',
      'end',
      'timezone',
      'people',
      'cover',
      'budget',
    ] as const
    const changes = Object.fromEntries(fields.filter((k) => h[k] !== trip[k]).map((k) => [k, h[k]]))
    if (!Object.keys(changes).length || (await p.editTrip(trip, changes, resolutions))) close()
  }
  return (
    <Modal title={trip ? 'Chỉnh sửa chuyến đi' : 'Tạo chuyến đi'} close={close} wide>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <label>
          Tên chuyến đi
          <input
            required
            maxLength={200}
            placeholder="Ví dụ: Đà Lạt mùa sương"
            value={h.title}
            onChange={(e) => update({ title: e.target.value })}
          />
        </label>
        <div className="grid2">
          <label>
            Điểm đến
            <input
              required
              maxLength={200}
              placeholder="Thành phố, địa danh"
              value={h.destination}
              onChange={(e) => update({ destination: e.target.value })}
            />
          </label>
          <label>
            Số người
            <input
              required
              type="number"
              min={1}
              max={10000}
              value={h.people || ''}
              onChange={(e) => update({ people: +e.target.value })}
            />
          </label>
        </div>
        <SelectField
          label="Thời gian"
          value={String(length)}
          options={[1, 2, 3, 4, 0].map((n) => ({
            value: String(n),
            label: n ? durationLabel(n) : 'Tùy chỉnh',
          }))}
          onChange={(value) => {
            const n = Number(value)
            setLength(n)
            if (n && h.start) update({ end: plus(h.start, n - 1) })
          }}
        />
        <div className="grid2">
          <label>
            Ngày bắt đầu
            <input
              type="date"
              required
              value={h.start}
              onChange={(e) => {
                const start = e.target.value
                update({ start, end: start && length ? plus(start, length - 1) : h.end })
              }}
            />
          </label>
          <label>
            Ngày kết thúc
            <input
              type="date"
              min={h.start}
              required
              value={h.end}
              onChange={(e) => {
                update({ end: e.target.value })
                setLength(0)
              }}
            />
          </label>
        </div>
        {valid && outside.length > 0 && (
          <div className="warning stack">
            <b>Các mục nằm ngoài lịch mới</b>
            <p>Chi thực tế đã ghi sẽ được giữ lại nếu xóa hoạt động.</p>
            {outside.flatMap((day) =>
              day.items.map((a) => (
                <SelectField
                  key={a.id}
                  label={fmt(day.date) + ' · ' + a.name}
                  required
                  placeholder="Chọn cách xử lý"
                  value={resolve[a.id] || ''}
                  onChange={(v) => setResolve({ ...resolve, [a.id]: v })}
                  options={[
                    ...list.map((date) => ({ value: date, label: 'Chuyển đến ' + fmt(date) })),
                    { value: 'delete', label: 'Xóa hoạt động' },
                  ]}
                />
              )),
            )}
          </div>
        )}
        <div className="grid2 zone-budget">
          <TimezoneField value={h.timezone} onChange={(timezone) => update({ timezone })} />
          <label>
            Ngân sách (₫)
            <input
              type="number"
              min="0"
              max="99999999999"
              value={h.budget || ''}
              placeholder="0"
              onChange={(e) => update({ budget: +e.target.value })}
            />
          </label>
        </div>
        <div>
          <div className="between">
            <b>Ảnh bìa</b>
            <label className="link row">
              <ImagePlus />
              Tải ảnh lên
              <input
                type="file"
                className="sr-only"
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  setLoading(true)
                  try {
                    const cover = await compress(f)
                    set((v) => ({ ...v, cover }))
                    warn('')
                  } catch {
                    warn('Không đọc được ảnh.')
                  } finally {
                    setLoading(false)
                  }
                }}
              />
            </label>
          </div>
          <div className="covers">
            {destinations.map((d) => (
              <button
                type="button"
                className={h.cover === d.image ? 'chosen' : ''}
                key={d.name}
                onClick={() => update({ cover: d.image })}
              >
                <img src={d.image} alt={d.name} />
                {h.cover === d.image && <Check />}
              </button>
            ))}
          </div>
          {h.cover.startsWith('data:') && (
            <img className="h-24 rounded-xl" src={h.cover} alt="Ảnh đã tải" />
          )}
          <input
            aria-label="URL ảnh bìa"
            placeholder="Hoặc dán đường dẫn ảnh https://…"
            value={
              h.cover.startsWith('http') || (!h.cover.startsWith('/') && !h.cover.startsWith('data:'))
                ? h.cover
                : ''
            }
            onChange={(e) => update({ cover: e.target.value || destinations[0].image })}
          />
        </div>
        {error && <p className="warning">{error}</p>}
        <small>Ai mở trang này cũng có thể xem, sửa và xóa chuyến đi.</small>
        <Actions busy={loading || p.busy || p.offline} label={trip ? 'Lưu thay đổi' : 'Tạo chuyến đi'} />
      </form>
    </Modal>
  )
}
