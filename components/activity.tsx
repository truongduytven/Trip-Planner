import { SelectField } from './fields'
import { useState, useLayoutEffect, useRef, type Dispatch, type SetStateAction } from 'react'
import {
  DndContext,
  useSensor,
  useSensors,
  PointerSensor,
  useDroppable,
  type DragEndEvent,
  pointerWithin,
  type CollisionDetection,
} from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  ArrowUp,
  ArrowDown,
  Car,
  MapPin,
  Navigation,
  Route,
  Copy,
  Lock,
  LockOpen,
  GripVertical,
  Clock3,
  Plus,
  Trash2,
  Pencil,
  TriangleAlert,
  Camera,
  Utensils,
  BedDouble,
  Sun,
  LogOut,
  CalendarArrowUp,
  ArrowRight,
  Ellipsis,
} from 'lucide-react'
import {
  mapLinks,
  moveActivity,
  clock,
  minutes,
  timeline,
  hour,
  fmt,
  shift,
  carryOver,
  types,
  emptyActivity,
  activitySchema,
  validCoord,
  validMap,
  money,
  type Activity,
  type Trip,
} from '@/lib/trip'
import type { Planner } from '@/lib/client'
import { Modal, Actions, type Close } from './ui'

// Sticky day tabs keep their viewport position while the timeline scrolls.
const locateDrop: CollisionDetection = (args) => {
  const point = args.pointerCoordinates
  if (point) {
    for (const target of args.droppableContainers) {
      if (!String(target.id).startsWith('day')) continue
      const rect = target.node.current?.getBoundingClientRect()
      if (
        rect &&
        point.x >= rect.left &&
        point.x <= rect.right &&
        point.y >= rect.top &&
        point.y <= rect.bottom
      )
        return [{ id: target.id }]
    }
  }
  return pointerWithin(args).filter((x) => !String(x.id).startsWith('day'))
}
const icons = [Camera, Utensils, Car, BedDouble, LogOut, Sun]
function Day({
  day,
  i,
  active,
  choose,
  readonly,
}: {
  day: string
  i: number
  active: boolean
  choose: Close
  readonly: boolean
}) {
  const { setNodeRef, isOver } = useDroppable({ id: 'day' + i, disabled: readonly || active })
  return (
    <button ref={setNodeRef} className={isOver ? 'over' : active ? 'active' : ''} onClick={choose}>
      Ngày {i + 1} <small>{fmt(day)}</small>
    </button>
  )
}
type Timing = ReturnType<typeof timeline>[number]
function Alerts({ time }: { time: Timing }) {
  if (!time.late && !time.overnight) return null
  return (
    <span className="alerts">
      <TriangleAlert />
      {[
        time.overlap ? 'Trùng lịch' : '',
        time.late ? 'Trễ ' + time.late + ' phút' : '',
        time.overnight ? 'Sang ngày sau' : '',
      ]
        .filter(Boolean)
        .join(' · ')}
    </span>
  )
}
function Links({ a, prev }: { a: Activity; prev?: Activity }) {
  const links = mapLinks(a)
  return (
    <div className="maplinks">
      <a href={links.open} target="_blank" rel="noopener noreferrer">
        <MapPin />
        Mở trên Google Maps
      </a>
      <a href={links.directions} target="_blank" rel="noopener noreferrer">
        <Navigation />
        Chỉ đường
      </a>
      {prev && (
        <a href={mapLinks(a, prev).directions} target="_blank" rel="noopener noreferrer">
          <Route />
          Từ điểm trước
        </a>
      )}
    </div>
  )
}
function Card({
  a,
  prev,
  time,
  readonly,
  open,
  lock,
  useArrival,
  insertAfter,
  manage,
  shared,
}: {
  a: Activity
  prev?: Activity
  time: Timing
  readonly: boolean
  open: Close
  lock: Close
  useArrival: Close
  insertAfter?: Close
  manage: Close
  shared: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: a.id,
    disabled: readonly,
    transition: { duration: 195, easing: 'cubic-bezier(.2,.8,.2,1)' },
    // dnd-kit displaces neighbours while dragging. The list settles after the drop.
    animateLayoutChanges: () => false,
  })
  const Icon = icons[types.indexOf(a.type)]
  return (
    <article
      ref={setNodeRef}
      className={'activity ' + (isDragging ? 'drag' : '')}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <div className="when" key={a.start}>
        <b>{a.start}</b>
        <small>{hour(time.end)}</small>
      </div>
      <i className={'type type' + types.indexOf(a.type)}>
        <Icon />
      </i>
      <div className="event">
        {(prev || time.late > 0) && (
          <div className="travel">
            <Car />
            {a.travel} phút · Đến dự kiến {hour(time.arrival)}
          </div>
        )}
        <div className="between">
          <div className="row">
            <span className="tag">{a.type}</span>
            {!shared ? (
              <button
                className={'lock row ' + (a.locked ? 'locked' : '')}
                aria-label={a.locked ? 'Mở khóa giờ' : 'Khóa giờ'}
                disabled={readonly}
                onClick={lock}
              >
                {a.locked ? (
                  <>
                    <Lock />
                    Đã khóa
                  </>
                ) : (
                  <LockOpen />
                )}
              </button>
            ) : (
              a.locked && <Lock />
            )}
          </div>
          {!shared && (
            <div className="row">
              <button className="icon" aria-label="Tùy chọn hoạt động" onClick={manage}>
                <Ellipsis />
              </button>
              <button
                className="icon handle"
                {...attributes}
                {...listeners}
                aria-label="Kéo hoạt động"
                disabled={readonly}
              >
                <GripVertical />
              </button>
            </div>
          )}
        </div>
        <button className="eventTitle ellipsis" onClick={open} title={a.name}>
          {a.name}
        </button>
        {a.address && <p className="muted">{a.address}</p>}
        <div className="row meta">
          <Clock3 />
          {a.duration} phút{!shared && a.cost > 0 && <span> · {money(a.cost)}</span>}
        </div>
        <Alerts time={time} />
        {!shared && !a.locked && time.late > 0 && time.arrival < 1440 && (
          <button className="link block mt-2 text-xs py-2" disabled={readonly} onClick={useArrival}>
            Dùng giờ đến {clock(time.arrival)}
          </button>
        )}
        {!shared && a.notes && <p className="notes">{a.notes}</p>}
        <Links a={a} prev={prev} />
      </div>
      {insertAfter && (
        <div className="insert-slot">
          <button
            className="insert-activity"
            type="button"
            title={'Thêm hoạt động sau ' + a.name}
            aria-label={'Thêm hoạt động sau ' + a.name}
            disabled={readonly}
            onClick={insertAfter}
          >
            <Plus />
          </button>
        </div>
      )}
    </article>
  )
}
function Edit({
  activity,
  between,
  close,
  submit,
  busy,
}: {
  activity?: Activity
  between?: { prev: Activity; next: Activity }
  close: Close
  submit: (v: Activity) => void
  busy: boolean
}) {
  const [a, set] = useState(() => {
      if (activity) return activity
      const draft = emptyActivity()
      if (between) {
        const end = minutes(between.prev.start) + between.prev.duration
        const available = minutes(between.next.start) - between.next.travel - end
        draft.start = end < 1440 ? clock(end) : ''
        if (available > 0) draft.duration = Math.min(available, draft.duration)
      }
      return draft
    }),
    [error, warn] = useState('')
  function update(patch: Partial<Activity>) {
    set({ ...a, ...patch })
  }
  return (
    <Modal close={close} title={activity ? 'Sửa hoạt động' : 'Thêm hoạt động'} wide>
      <form
        className={between ? 'stack quick-insert' : 'stack'}
        onSubmit={(e) => {
          e.preventDefault()
          if (!validMap(a.maps.trim()))
            return warn('Cần link Google Maps HTTPS hợp lệ, bao gồm maps.app.goo.gl.')
          if (!validCoord(a.coords.trim())) return warn('Tọa độ cần có dạng vĩ độ, kinh độ.')
          const v = activitySchema.safeParse(a)
          if (!v.success) return warn('Kiểm tra lại tên, thời gian và chi phí.')
          submit(v.data)
        }}
      >
        {between && (
          <div className="insert-context row">
            <span className="ellipsis" title={between.prev.name}>
              Sau {between.prev.name}
            </span>
            <ArrowRight />
            <span className="ellipsis" title={between.next.name}>
              Trước {between.next.name}
            </span>
          </div>
        )}
        <label>
          Tên hoạt động hoặc địa điểm
          <input
            required
            maxLength={200}
            value={a.name}
            onChange={(e) => update({ name: e.target.value })}
            placeholder="Ví dụ: Hồ Xuân Hương"
          />
        </label>
        <SelectField
          label="Loại hoạt động"
          value={a.type}
          options={types}
          onChange={(type) => update({ type: type as Activity['type'] })}
        />
        <div className="grid2">
          <label>
            Giờ bắt đầu
            <input
              type="time"
              required
              value={a.start}
              onChange={(e) => update({ start: e.target.value })}
            />
          </label>
          <label>
            Thời lượng (phút)
            <input
              type="number"
              min={1}
              max={1440}
              required
              value={a.duration || ''}
              onChange={(e) => update({ duration: +e.target.value })}
            />
          </label>
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={a.locked}
            onChange={(e) => update({ locked: e.target.checked })}
          />
          Khóa giờ bắt đầu
        </label>
        <label>
          Di chuyển từ điểm trước (phút)
          <input
            type="number"
            min={0}
            max={1440}
            value={a.travel || ''}
            placeholder="0"
            onChange={(e) => update({ travel: +e.target.value })}
          />
        </label>
        <details open={!between}>
          <summary className="link" hidden={!between}>
            Địa chỉ, bản đồ, chi phí và ghi chú
          </summary>
          <div className="stack">
            <label>
              Địa chỉ
              <input
                maxLength={500}
                value={a.address}
                onChange={(e) => update({ address: e.target.value })}
              />
            </label>
            <label>
              Tọa độ (nếu có)
              <input
                value={a.coords}
                placeholder="11.943, 108.442"
                onChange={(e) => update({ coords: e.target.value })}
              />
            </label>
            <label>
              Link Google Maps
              <input
                type="url"
                value={a.maps}
                placeholder="https://maps.app.goo.gl/…"
                onChange={(e) => update({ maps: e.target.value })}
              />
            </label>
            <small>Chỉ đường dùng tọa độ hoặc tên và địa chỉ. Link gốc dùng để mở địa điểm.</small>
            <label>
              Chi phí dự kiến (₫)
              <input
                type="number"
                min={0}
                max={99999999999}
                placeholder="0"
                value={a.cost || ''}
                onChange={(e) => update({ cost: +e.target.value })}
              />
            </label>
            <label>
              Ghi chú riêng
              <textarea
                maxLength={5000}
                value={a.notes}
                onChange={(e) => update({ notes: e.target.value })}
              />
            </label>
          </div>
        </details>
        {error && <p className="warning">{error}</p>}
        <Actions busy={busy} label={activity ? 'Lưu thay đổi' : 'Thêm hoạt động'} />
      </form>
    </Modal>
  )
}
function useReorderMotion(items: Activity[]) {
  const list = useRef<HTMLDivElement>(null)
  const before = useRef(new Map<Element, DOMRect>())
  const running = useRef<Animation[]>([])

  function stop() {
    running.current.forEach((animation) => animation.cancel())
    running.current = []
  }

  function capture() {
    if (!list.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Include the pointer displacement, not just the original list positions.
    for (const card of list.current.querySelectorAll('.activity')) {
      before.current.set(card, card.getBoundingClientRect())
    }
    stop()
  }

  useLayoutEffect(() => {
    const positions = before.current
    if (!positions.size) return
    const offsets = Array.from(positions, ([card, prev]) => {
      const next = card.getBoundingClientRect()
      return { card, x: prev.left - next.left, y: prev.top - next.top }
    })
    positions.clear()
    for (const { card, x, y } of offsets) {
      if (!card.isConnected || (Math.abs(x) < 1 && Math.abs(y) < 1)) continue
      running.current.push(
        card.animate([{ translate: x + 'px ' + y + 'px' }, { translate: '0px 0px' }], {
          duration: 225,
          easing: 'cubic-bezier(.2,.8,.2,1)',
          id: 'reorder',
        }),
      )
    }
  }, [items])

  return { list, capture, stop }
}

export type PanelProps = { t: Trip; p: Planner }
export default function Schedule({
  t,
  p,
  shared,
  index,
  select,
}: { shared: boolean; index: number; select: Dispatch<SetStateAction<number>> } & PanelProps) {
  const [mode, show] = useState(''),
    [pos, pick] = useState(0),
    [preview, setPreview] = useState<Activity[]>([])
  const readonly = shared || p.offline || p.busy
  const items = t.days[index].items,
    a = items[pos],
    carry = carryOver(t.days, index),
    times = timeline(items, carry)
  const { list, capture, stop } = useReorderMotion(items)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  function close() {
    show('')
  }
  async function change(next: Activity[]) {
    const days = structuredClone(t.days)
    days[index].items = next
    const ids = new Set(days.flatMap((d) => d.items.map((a) => a.id)))
    const expenses = t.expenses.map((e) =>
      e.activityId && !ids.has(e.activityId) ? { ...e, activityId: null } : e,
    )
    if (await p.save({ ...t, days, expenses })) close()
  }
  async function move(i: number, j: number, day = index) {
    if (readonly || !items[i] || (day === index && i === j)) return
    const days = moveActivity(t.days, index, i, day, j)
    if (day === index) capture()
    close()
    select(day)
    const saved = await p.saveSchedule(t, days)
    if (!saved && day !== index) select((current) => (current === day ? index : current))
  }
  function drop({ active, over }: DragEndEvent) {
    if (readonly || !over || over.id === active.id) return
    const i = items.findIndex((a) => a.id === active.id)
    if (String(over.id).startsWith('day')) return void move(i, 0, Number(String(over.id).slice(3)))
    const j = items.findIndex((a) => a.id === over.id)
    if (i >= 0 && j >= 0) void move(i, j)
  }
  function propose(from: number) {
    try {
      setPreview(shift(items, from, carry))
      show('preview')
    } catch (e) {
      p.setError((e as Error).message)
    }
  }
  return (
    <DndContext
      accessibility={{
        screenReaderInstructions: {
          draggable: 'Chọn Tùy chọn hoạt động để chuyển lên, xuống hoặc sang ngày khác.',
        },
        announcements: {
          onDragStart: () => 'Đang kéo hoạt động',
          onDragOver: ({ over }) => (over ? 'Có thể thả ở đây' : 'Đang ở ngoài lịch'),
          onDragCancel: () => 'Đã hủy',
          onDragEnd: ({ over }) => (over ? 'Đã thả hoạt động' : 'Đã hủy'),
        },
      }}
      sensors={sensors}
      autoScroll={{ threshold: { x: 0, y: 0.006 } }}
      collisionDetection={locateDrop}
      onDragStart={stop}
      onDragEnd={drop}
    >
      <div className="days">
        {t.days.map((d, i) => (
          <Day
            key={d.date}
            i={i}
            day={d.date}
            active={index === i}
            choose={() => select(i)}
            readonly={readonly}
          />
        ))}
      </div>
      <div className="between dayhead">
        <h2 key={index}>
          Ngày {index + 1} <span>· {fmt(t.days[index].date, 'dd/MM/yyyy')}</span>
        </h2>
        {!shared && (
          <button className="btn add" onClick={() => show('add')} disabled={readonly}>
            <Plus />
            Thêm hoạt động
          </button>
        )}
      </div>
      <div className="day-content" key={index} ref={list}>
        {times.some((x) => x.late || x.overnight) && (
          <div className="warning between">
            <span className="row">
              <TriangleAlert />
              {times.filter((x) => x.late || x.overnight).length} mục cần chú ý
            </span>
            {!shared && (
              <button className="link" disabled={readonly} onClick={() => propose(0)}>
                Dời các mục sau
              </button>
            )}
          </div>
        )}
        {!items.length && <div className="empty">Chưa có hoạt động trong ngày này.</div>}
        <SortableContext items={items} strategy={verticalListSortingStrategy}>
          {items.map((item, i) => (
            <Card
              key={item.id}
              a={item}
              prev={items[i - 1]}
              shared={shared}
              time={times[i]}
              readonly={readonly}
              insertAfter={
                !shared && !p.offline && i < items.length - 1
                  ? () => {
                      p.setToast('')
                      pick(i)
                      show('insert')
                    }
                  : undefined
              }
              open={() => {
                pick(i)
                show('info')
              }}
              manage={() => {
                pick(i)
                show('menu')
              }}
              lock={() => change(items.map((v) => (v === item ? { ...v, locked: !v.locked } : v)))}
              useArrival={() => {
                const days = t.days.slice()
                const updated = items.slice()
                updated[i] = { ...item, start: clock(times[i].arrival) }
                days[index] = { ...days[index], items: updated }
                void p.saveSchedule(t, days)
              }}
            />
          ))}
        </SortableContext>
      </div>
      {(mode === 'add' || mode === 'edit' || mode === 'insert') && (
        <Edit
          activity={mode === 'edit' ? a : undefined}
          between={mode === 'insert' ? { prev: a, next: items[pos + 1] } : undefined}
          close={close}
          busy={readonly}
          submit={(v) => {
            if (mode === 'edit') return change(items.map((it) => (it === a ? v : it)))
            const at = mode === 'insert' ? pos + 1 : items.length
            return change([...items.slice(0, at), v, ...items.slice(at)])
          }}
        />
      )}
      {mode === 'info' && a && (
        <Modal title="Chi tiết hoạt động" close={close}>
          <div className="stack">
            <h3>{a.name}</h3>
            <p>
              {a.address} {a.coords}
            </p>
            <p>
              {a.start} – {hour(times[pos].end)} · {a.type}
            </p>
            <p>
              Đến dự kiến {hour(times[pos].arrival)} · Kết thúc dự kiến {hour(times[pos].finish)}
            </p>
            <Alerts time={times[pos]} />
            {!shared && (
              <>
                <p>{money(a.cost)}</p>
                <p className="notes">{a.notes}</p>
              </>
            )}
            <Links a={a} prev={items[pos - 1]} />
            {!shared && (
              <button className="btn" disabled={readonly} onClick={() => show('edit')}>
                <Pencil />
                Sửa hoạt động
              </button>
            )}
          </div>
        </Modal>
      )}
      {mode === 'menu' && a && (
        <Modal title="Tùy chọn hoạt động" close={close}>
          <div className="stack">
            <h3>{a.name}</h3>
            <div className="grid2">
              <button className="btn ghost" disabled={readonly} onClick={() => show('edit')}>
                <Pencil />
                Chỉnh sửa
              </button>
              <button
                className="btn ghost"
                disabled={readonly}
                onClick={() =>
                  change([
                    ...items.slice(0, pos + 1),
                    { ...a, id: crypto.randomUUID() },
                    ...items.slice(pos + 1),
                  ])
                }
              >
                <Copy />
                Nhân bản
              </button>
              <button
                className="btn ghost"
                disabled={readonly || pos === 0}
                onClick={() => move(pos, pos - 1)}
              >
                <ArrowUp />
                Chuyển lên
              </button>
              <button
                className="btn ghost"
                disabled={readonly || pos === items.length - 1}
                onClick={() => move(pos, pos + 1)}
              >
                <ArrowDown />
                Chuyển xuống
              </button>
            </div>
            {t.days.length > 1 && (
              <SelectField
                label="Chuyển ngày"
                disabled={readonly}
                value={String(index)}
                onChange={(v) => void move(pos, 0, Number(v))}
                options={t.days.map((d, i) => ({
                  value: String(i),
                  label: 'Ngày ' + (i + 1) + ' · ' + fmt(d.date),
                }))}
              />
            )}
            <button
              className="btn ghost"
              disabled={readonly || pos === items.length - 1}
              onClick={() => propose(pos + 1)}
            >
              <CalendarArrowUp />
              Dời các mục sau
            </button>
            <button
              className="btn danger"
              disabled={readonly}
              onClick={() => {
                if (confirm('Xóa hoạt động này và giữ lại khoản chi thực tế?'))
                  void change(items.filter((v) => v !== a))
              }}
            >
              <Trash2 />
              Xóa hoạt động
            </button>
          </div>
        </Modal>
      )}
      {mode === 'preview' && (
        <Modal title="Xem trước lịch mới" close={close}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              void change(preview)
            }}
          >
            <p>
              Chỉ dời các mục chưa khóa trong ngày này. Các cảnh báo bên dưới vẫn còn sau khi áp dụng.
            </p>
            {timeline(preview, carry).map((time, i) => (
              <div key={preview[i].id}>
                <b>{preview[i].name}</b>
                <p className="row">
                  {items[i].start}
                  <ArrowRight />
                  {preview[i].start} {preview[i].locked && <Lock />} · Đến {hour(time.arrival)}
                </p>
                <Alerts time={time} />
              </div>
            ))}
            <Actions busy={readonly} label="Áp dụng" />
          </form>
        </Modal>
      )}
    </DndContext>
  )
}
