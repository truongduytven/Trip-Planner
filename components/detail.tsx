import { useState } from 'react'
import {
  ArrowLeft,
  MapPin,
  Users,
  CalendarDays,
  Share2,
  Ellipsis,
  Printer,
  Download,
  CircleCheck,
  CloudDownload,
  Copy,
  Trash2,
  Archive,
  Pencil,
  ListChecks,
  Wallet,
  Clock3,
  Link2,
  Unlink,
  Globe,
} from 'lucide-react'
import { fmt, durationLabel, tripSchema, timeline, carryOver, hour, type Trip } from '@/lib/trip'
import type { Planner } from '@/lib/client'
import { Modal, Cover } from './ui'
import TripForm from './trip-form'
import { Tabs } from './tabs'
import Schedule from './activity'
import { Budget, Checklist, Costs, Progress } from './panels'
function download(t: Trip) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 1, trip: tripSchema.parse(t) }, null, 2)], {
      type: 'application/json',
    }),
  )
  const a = document.createElement('a')
  a.download = 'TripPlanner-' + t.start + '.json'
  a.href = url
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
function Printable({ t }: { t: Trip }) {
  return (
    <div className="print">
      <h1>{t.title}</h1>
      <p>
        {t.destination} · {t.timezone}
      </p>
      {t.days.map((day, i) => {
        const times = timeline(day.items, carryOver(t.days, i))
        return (
          <section key={day.date}>
            <h2>
              Ngày {i + 1} · {fmt(day.date, 'dd/MM/yyyy')}
            </h2>
            {day.items.map((a, j) => (
              <div key={a.id}>
                <b>
                  {a.start} – {hour(times[j].end)} {a.locked ? '(cố định)' : ''} · {a.name}
                </b>
                <p>
                  {a.address} {j > 0 && ' · Di chuyển ' + a.travel + ' phút'}{' '}
                  {times[j].late > 0 && ' · Trễ ' + times[j].late + ' phút'}
                </p>
              </div>
            ))}
          </section>
        )
      })}
    </div>
  )
}
export default function Detail({ t, p, shared }: { t: Trip; p: Planner; shared: boolean }) {
  const [tab, choose] = useState(0),
    [day, select] = useState(0),
    [mode, set] = useState('')
  const close = () => set('')
  const disabled = p.offline || p.busy
  const saved = p.savedIds.includes(t.id)
  const link = t.token ? location.origin + '/#view/' + t.token : ''
  return (
    <>
      <Printable t={t} />
      <main className="wrap detail">
        <div className="between toolbar">
          <a
            href={shared ? '/' : '#'}
            className="row link"
            aria-label={shared ? 'Trang chủ' : 'Chuyến đi'}
          >
            <ArrowLeft />
            <span>{shared ? 'Trang chủ' : 'Chuyến đi'}</span>
          </a>
          <div className="row">
            {!shared && (
              <button
                className="btn ghost save-offline"
                disabled={disabled || p.loading}
                title={saved ? 'Gỡ bản ngoại tuyến' : 'Lưu ngoại tuyến'}
                aria-pressed={saved}
                onClick={() => {
                  if (
                    !saved ||
                    confirm('Gỡ bản ngoại tuyến khỏi thiết bị này? Chuyến đi vẫn được lưu trên máy chủ.')
                  )
                    void p.toggleOffline(t)
                }}
              >
                {saved ? <CircleCheck /> : <CloudDownload />}
                {saved ? 'Đã lưu ngoại tuyến' : 'Lưu ngoại tuyến'}
              </button>
            )}
            <button aria-label="In lịch trình" className="icon" onClick={() => window.print()}>
              <Printer />
            </button>
            {!shared && (
              <>
                <button
                  className="btn ghost share-trip"
                  aria-label="Chia sẻ"
                  disabled={disabled}
                  onClick={() => set('share')}
                >
                  <Share2 />
                  <span>Chia sẻ</span>
                </button>
                <button
                  className="icon"
                  disabled={p.busy}
                  aria-label="Quản lý chuyến đi"
                  onClick={() => set('more')}
                >
                  <Ellipsis />
                </button>
              </>
            )}
          </div>
        </div>
        <div className="hero banner">
          <Cover src={t.cover} alt={t.destination} />
          <div className="heroContent">
            <div className="row">
              <MapPin />
              {t.destination}
            </div>
            <h1>{t.title}</h1>
            <div className="row details">
              <span>
                <CalendarDays />
                {fmt(t.start)}
                {t.start !== t.end && ' – ' + fmt(t.end)}/{t.end.slice(0, 4)}
              </span>
              <span>
                <Clock3 />
                {durationLabel(t.days.length)}
              </span>
              {!shared && (
                <span>
                  <Users />
                  {t.people} người
                </span>
              )}
              <span>
                <Globe />
                {t.timezone}
              </span>
            </div>
          </div>
        </div>
        {!shared && (
          <Tabs
            className="sections"
            active={tab}
            choose={choose}
            items={[
              { name: 'Lịch trình', icon: CalendarDays },
              { name: 'Checklist', icon: ListChecks },
              { name: 'Chi phí', icon: Wallet },
            ]}
          />
        )}
        <div className={'layout ' + (shared ? 'shared' : '')}>
          <section key={tab}>
            {tab === 0 ? (
              <Schedule
                p={p}
                t={t}
                shared={shared}
                index={Math.min(day, t.days.length - 1)}
                select={select}
              />
            ) : tab === 1 ? (
              <Checklist p={p} t={t} />
            ) : (
              <Costs p={p} t={t} />
            )}
          </section>
          {!shared && (
            <aside className="panel stack">
              <h2>Tổng quan</h2>
              <div className="between">
                <span>Hoạt động</span>
                <b>{t.days.flatMap((d) => d.items).length}</b>
              </div>
              <button onClick={() => choose(1)}>
                <Progress t={t} />
              </button>
              {tab !== 2 && <Budget t={t} />}
              <button className="btn ghost" onClick={() => download(t)}>
                <Download />
                Xuất JSON
              </button>
            </aside>
          )}
        </div>
        {mode === 'edit' && <TripForm trip={t} p={p} close={close} />}
        {mode === 'more' && (
          <Modal title="Quản lý chuyến đi" close={close}>
            <div className="stack">
              <button className="btn" disabled={disabled} onClick={() => set('edit')}>
                <Pencil />
                Chỉnh sửa chuyến đi
              </button>
              <button
                className="btn ghost"
                disabled={disabled}
                onClick={() =>
                  p.create({
                    ...tripSchema.parse(t),
                    title: t.title.slice(0, 188) + ' (Bản sao)',
                    archived: false,
                  })
                }
              >
                <Copy />
                Nhân bản
              </button>
              <button
                className="btn ghost"
                disabled={disabled}
                onClick={async () => {
                  if (await p.archive(t)) close()
                }}
              >
                <Archive />
                {t.archived ? 'Bỏ lưu trữ' : 'Lưu trữ'}
              </button>
              <button className="btn ghost" onClick={() => download(t)}>
                <Download />
                Xuất JSON
              </button>
              <button
                className="btn danger"
                disabled={disabled}
                onClick={() => {
                  if (confirm('Xóa vĩnh viễn chuyến đi, mọi dữ liệu và liên kết chia sẻ?'))
                    void p.remove(t)
                }}
              >
                <Trash2 />
                Xóa chuyến đi
              </button>
            </div>
          </Modal>
        )}
        {mode === 'share' && (
          <Modal title="Chia sẻ lịch trình" close={close}>
            <div className="stack">
              <p>
                Liên kết này chỉ hiện lịch trình và địa điểm. Ai vào trang chính đều có thể xem ghi chú,
                checklist, chi phí và chỉnh sửa hoặc xóa chuyến.
              </p>
              {link && (
                <>
                  <input
                    readOnly
                    value={link}
                    aria-label="Liên kết chỉ xem"
                    onFocus={(e) => e.target.select()}
                  />
                  <button
                    className="btn"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(link)
                        p.setToast('Đã sao chép liên kết')
                      } catch {
                        p.setError('Chọn và sao chép liên kết trong ô phía trên.')
                      }
                    }}
                  >
                    <Copy />
                    Sao chép liên kết
                  </button>
                  {typeof navigator.share === 'function' && (
                    <button
                      className="btn ghost"
                      onClick={() => navigator.share({ title: t.title, url: link }).catch(() => {})}
                    >
                      <Share2 />
                      Chia sẻ qua ứng dụng
                    </button>
                  )}
                </>
              )}
              <button
                className={link ? 'btn danger' : 'btn'}
                disabled={disabled}
                onClick={() => p.share(t)}
              >
                {link ? (
                  <>
                    <Unlink />
                    Thu hồi liên kết
                  </>
                ) : (
                  <>
                    <Link2 />
                    Bật liên kết chỉ xem
                  </>
                )}
              </button>
            </div>
          </Modal>
        )}
      </main>
    </>
  )
}
