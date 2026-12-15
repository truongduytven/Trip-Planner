'use client'
import { useState, useEffect, useRef } from 'react'
import {
  ArrowUpRight,
  ArrowRight,
  Archive,
  CalendarDays,
  Compass,
  FileUp,
  ChevronDown,
  ChevronRight,
  UsersRound,
  Plus,
  Search,
  MapPin,
  Users,
  CheckCircle2,
  WifiOff,
  CircleCheck,
  RefreshCw,
  X,
  LoaderCircle,
  History,
  BriefcaseBusiness,
  Map,
  Plane,
} from 'lucide-react'
import {
  destinations,
  demo,
  today,
  fmt,
  backupSchema,
  durationLabel,
  countDays,
  type TripSummary,
} from '@/lib/trip'
import { usePlanner, type Planner } from '@/lib/client'
import { Modal, Cover } from '@/components/ui'
import TripForm from '@/components/trip-form'
import Detail from '@/components/detail'
import { Tabs } from '@/components/tabs'

function Header({ p }: { p: Planner }) {
  const [profile, set] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const explore = p.path === 'explore'
  return (
    <header>
      <div className="wrap between">
        <a href="#" className="brand row">
          <img src="/mark.svg" alt="" />
          Trip Planner
        </a>
        <nav>
          <a href="#" className={!explore ? 'active' : ''}>
            <BriefcaseBusiness />
            Chuyến đi
          </a>
          <a href="#explore" className={explore ? 'active' : ''}>
            <Compass />
            Khám phá
          </a>
        </nav>
        <div className="row tools">
          <input
            type="file"
            hidden
            ref={file}
            accept=".json,application/json"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                if (f.size > 3500000) throw Error()
                const parsed = backupSchema.parse(JSON.parse(await f.text()))
                await p.create(parsed.trip)
              } catch {
                p.setError('Tệp JSON không hợp lệ, sai phiên bản hoặc quá lớn.')
              }
            }}
          />
          <button
            title="Nhập JSON"
            aria-label="Nhập JSON"
            className="import row"
            disabled={p.offline || p.busy || p.loading}
            onClick={() => file.current?.click()}
          >
            <FileUp />
            <span>Nhập JSON</span>
          </button>
          <button
            className="row profile"
            aria-label="Tất cả chuyến đi dùng chung"
            onClick={() => set(true)}
          >
            <span>
              <UsersRound />
            </span>
            <ChevronDown />
          </button>
        </div>
      </div>
      {profile && (
        <Modal title="Tất cả chuyến đi dùng chung" close={() => set(false)}>
          <div className="stack">
            <p>
              Mọi người có địa chỉ trang này đều xem, sửa và xóa được tất cả chuyến đi, kể cả ghi chú,
              checklist và chi phí. Chỉ lưu thông tin bạn muốn chia sẻ.
            </p>
            <p>
              Khi đổi thiết bị, chỉ cần mở lại cùng địa chỉ web. Chọn “Xuất JSON” để sao lưu. “Nhập JSON”
              sẽ tạo thêm một chuyến trong danh sách chung.
            </p>
            <p>
              Để xem ngoại tuyến, hãy mở chuyến và chọn “Lưu ngoại tuyến” khi có mạng. Khả năng dẫn đường
              ngoại tuyến phụ thuộc vào Google Maps. Bạn có thể thêm Trip Planner vào màn hình chính từ
              trình đơn của trình duyệt.
            </p>
            {!p.offline && (
              <a href="#explore" className="btn" onClick={() => set(false)}>
                <Compass />
                Khám phá điểm đến
              </a>
            )}
          </div>
        </Modal>
      )}
    </header>
  )
}
function normalize(s: string) {
  return s
    .toLocaleLowerCase('vi')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replaceAll('đ', 'd')
    .trim()
}
const tabs = [
  { name: 'Sắp tới', icon: CalendarDays },
  { name: 'Đã qua', icon: History },
  { name: 'Đã lưu trữ', icon: Archive },
]
function Home({ p }: { p: Planner }) {
  const [tab, setTab] = useState(0),
    [query, search] = useState(''),
    [form, set] = useState(-2)
  const filter = (t: TripSummary) => (t.archived ? 2 : t.end < today(t.timezone) ? 1 : 0)
  const trips = p.trips
    .filter(
      (t) =>
        filter(t) === tab &&
        [t.title, t.destination].some((s) => normalize(s).includes(normalize(query))),
    )
    .sort((a, b) => a.start.localeCompare(b.start) * (tab === 1 ? -1 : 1))
  const disabled = p.busy || p.offline || p.loading
  return (
    <main className="wrap home" data-has-trips={p.trips.length > 0}>
      {p.offline ? (
        <h1 className="offline-heading">Chuyến đi đã lưu ngoại tuyến</h1>
      ) : (
        <section className="hero">
          <img
            src="/images/hero.webp"
            alt="Dòng sông uốn lượn giữa núi đá và đồng lúa ở Tam Cốc, Ninh Bình"
            fetchPriority="high"
          />
          <div className="heroContent">
            <h1>Hành trình chung</h1>
            <p>Mọi người đều có thể xem, sửa và xóa chuyến đi.</p>
            <button className="btn terra" disabled={disabled} onClick={() => set(-1)}>
              <Plus />
              Tạo chuyến đi
            </button>
          </div>
          <span className="location row">
            <MapPin />
            Tam Cốc, Ninh Bình
          </span>
        </section>
      )}
      <section className="mytrips">
        <div className="between filters">
          <Tabs
            active={tab}
            choose={setTab}
            items={tabs.map((item, i) => ({
              ...item,
              count: p.trips.filter((t) => filter(t) === i).length,
            }))}
          />
          <label className="search">
            <Search />
            <input
              aria-label="Tìm chuyến đi"
              type="search"
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="Tìm tên chuyến đi, điểm đến…"
            />
          </label>
        </div>
        {p.loading ? (
          <div className="empty">
            <LoaderCircle className="animate-spin" /> Đang tải chuyến đi…
          </div>
        ) : trips.length ? (
          <div className="tripgrid" key={tab}>
            {trips.map((t) => (
              <a className="tripcard" key={t.id} href={'#trip/' + t.id}>
                <div className="trip-photo">
                  <Cover src={t.cover} alt={t.destination} />
                  {p.savedIds.includes(t.id) && (
                    <span className="saved-mark" title="Đã lưu ngoại tuyến">
                      <CircleCheck aria-label="Đã lưu ngoại tuyến" />
                    </span>
                  )}
                </div>
                <div className="trip-info">
                  <div className="trip-heading">
                    <h3 title={t.title} className="ellipsis">
                      {t.title}
                    </h3>
                    <ChevronRight aria-hidden="true" />
                  </div>
                  <p className="row">
                    <MapPin />
                    <span className="ellipsis">{t.destination}</span>
                  </p>
                  <div className="trip-meta">
                    <span className="row trip-dates">
                      <CalendarDays />
                      {fmt(t.start)}
                      {t.end !== t.start ? ' – ' + fmt(t.end, 'dd/MM/yyyy') : '/' + t.start.slice(0, 4)}
                    </span>
                    <span className="badge">{durationLabel(countDays(t.start, t.end))}</span>
                    <span className="row trip-people">
                      <Users />
                      {t.people} người
                    </span>
                  </div>
                </div>
              </a>
            ))}
          </div>
        ) : (
          <div className="empty" key={tab}>
            <img alt="" src="/empty.svg" />
            <div>
              <h3>
                {query
                  ? 'Không tìm thấy chuyến đi'
                  : p.offline && !p.trips.length
                    ? 'Chưa có chuyến ngoại tuyến'
                    : tab === 1
                      ? 'Chưa có chuyến đi đã qua'
                      : tab === 2
                        ? 'Chưa có chuyến đi lưu trữ'
                        : 'Chưa có chuyến đi sắp tới'}
              </h3>
              <p>
                {query
                  ? 'Thử tìm theo tên khác hoặc điểm đến.'
                  : p.offline
                    ? 'Khi có mạng, mở chuyến đi và chọn “Lưu ngoại tuyến” để xem tại đây.'
                    : tab === 2
                      ? 'Những chuyến bạn lưu trữ sẽ xuất hiện ở đây.'
                      : tab === 1
                        ? 'Các chuyến đã kết thúc sẽ xuất hiện ở đây.'
                        : 'Tạo chuyến đi mới hoặc bắt đầu với lịch trình mẫu.'}
              </p>
              {query ? (
                <button className="link row" onClick={() => search('')}>
                  Xóa tìm kiếm
                </button>
              ) : (
                !tab &&
                !p.offline && (
                  <button className="link row" disabled={disabled} onClick={() => p.create(demo())}>
                    <Map />
                    Dùng bản mẫu Đà Lạt <ArrowRight />
                  </button>
                )
              )}
            </div>
          </div>
        )}
      </section>
      {!p.offline && (
        <section id="explore">
          <div className="between">
            <h2>Gợi ý điểm đến</h2>
            {p.trips.length > 0 && (
              <button className="row link" disabled={disabled} onClick={() => p.create(demo())}>
                Dùng bản mẫu <ArrowRight />
              </button>
            )}
          </div>
          <div className="places">
            {destinations.map((d, i) => (
              <button
                key={d.name}
                disabled={disabled}
                onClick={() => set(i)}
                aria-label={'Tạo chuyến đi đến ' + d.name}
              >
                <img src={d.image} alt={d.description} />
                <span>{d.name}</span>
                <i>
                  <ArrowUpRight />
                </i>
              </button>
            ))}
          </div>
        </section>
      )}
      {form !== -2 && <TripForm p={p} place={destinations[form]} close={() => set(-2)} />}
    </main>
  )
}
export default function Page() {
  const p = usePlanner()
  const { setError } = p
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then(() => navigator.serviceWorker.ready)
        .then((r) => r.active?.postMessage(performance.getEntriesByType('resource').map((x) => x.name)))
        .catch(() => setError('Không thể cài chế độ ngoại tuyến.'))
    }
  }, [setError])
  const shared = p.path.startsWith('view/')
  const t = shared ? p.view : p.detail && 'trip/' + p.detail.id === p.path ? p.detail : undefined
  return (
    <>
      {shared ? (
        <header>
          <div className="wrap between">
            <a href="#" className="brand row">
              <img src="/mark.svg" alt="" />
              Trip Planner
            </a>
            <b>Chỉ xem</b>
          </div>
        </header>
      ) : (
        <Header p={p} />
      )}
      {(p.offline || p.pending > 0) && (
        <div className="status">
          <span className="row">
            {p.offline ? (
              <>
                <WifiOff />
                {t ? 'Ngoại tuyến · Chỉ có thể tick checklist' : 'Ngoại tuyến'}
              </>
            ) : (
              <>
                <RefreshCw />
                Đang chờ đồng bộ
              </>
            )}
          </span>
          {p.pending > 0 && <span>{p.pending} thay đổi</span>}
        </div>
      )}
      {p.error && (
        <div role="alert" className="toast fail">
          <span>{p.error}</span>
          <button className="icon" aria-label="Thử lại" onClick={() => void p.refresh().catch(() => {})}>
            <RefreshCw />
          </button>
          <button className="icon" aria-label="Bỏ qua" onClick={() => p.setError('')}>
            <X />
          </button>
        </div>
      )}
      {!p.error && (p.toast || p.busy) && (
        <div className="toast" role="status">
          {p.busy ? (
            <>
              <LoaderCircle className="animate-spin" />
              Đang lưu…
            </>
          ) : (
            <>
              <CheckCircle2 />
              {p.toast}
            </>
          )}
        </div>
      )}
      {t ? (
        <Detail key={t.id || 'view'} t={t} p={p} shared={shared} />
      ) : shared || p.path.startsWith('trip/') ? (
        <div className="empty stack">
          {p.loading
            ? 'Đang tải…'
            : p.offline
              ? shared
                ? 'Cần kết nối mạng để xem liên kết chia sẻ.'
                : 'Chưa có bản ngoại tuyến. Hãy kết nối mạng và chọn “Lưu ngoại tuyến” trong chuyến đi.'
              : 'Chuyến đi không khả dụng.'}
          <a className="link" href="#">
            Về trang chủ
          </a>
        </div>
      ) : (
        <Home p={p} />
      )}
      <footer className="wrap row">
        <Plane />
        Trip Planner
      </footer>
    </>
  )
}
