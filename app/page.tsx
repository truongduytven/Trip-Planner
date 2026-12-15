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
  UserRound,
  Plus,
  Search,
  MapPin,
  Users,
  CheckCircle2,
  WifiOff,
  RefreshCw,
  X,
  LoaderCircle,
  History,
  BriefcaseBusiness,
  Map,
  Plane,
} from 'lucide-react'
import { destinations, demo, today, fmt, backupSchema, durationLabel, type Trip } from '@/lib/trip'
import { usePlanner, type Planner } from '@/lib/client'
import { Modal, Cover } from '@/components/ui'
import TripForm from '@/components/trip-form'
import Detail from '@/components/detail'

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
          <button className="row profile" aria-label="Phiên khách" onClick={() => set(true)}>
            <span>
              <UserRound />
            </span>
            <ChevronDown />
          </button>
        </div>
      </div>
      {profile && (
        <Modal title="Phiên khách" close={() => set(false)}>
          <div className="stack">
            <p>
              Chuyến đi của bạn gắn với cookie trên trình duyệt này. Xóa cookie hoặc dùng cửa sổ ẩn danh
              có thể làm mất quyền chỉnh sửa.
            </p>
            <p>
              Mở chuyến đi, chọn “Xuất JSON” để sao lưu. Dùng “Nhập JSON” trên thiết bị khác để tạo bản
              sao riêng.
            </p>
            <p>
              Để xem ngoại tuyến, hãy mở chuyến trước khi mất mạng. Khả năng dẫn đường ngoại tuyến phụ
              thuộc vào Google Maps. Bạn có thể thêm Trip Planner vào màn hình chính từ trình đơn của
              trình duyệt.
            </p>
            <a href="#explore" className="btn" onClick={() => set(false)}>
              <Compass />
              Khám phá điểm đến
            </a>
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
  const filter = (t: Trip) => (t.archived ? 2 : t.end < today(t.timezone) ? 1 : 0)
  const trips = p.trips
    .filter(
      (t) =>
        filter(t) === tab &&
        [t.title, t.destination].some((s) => normalize(s).includes(normalize(query))),
    )
    .sort((a, b) => a.start.localeCompare(b.start) * (tab === 1 ? -1 : 1))
  const disabled = p.busy || p.offline || p.loading
  return (
    <main className="wrap home">
      <section className="hero">
        <img
          src="/images/hero.webp"
          alt="Dòng sông uốn lượn giữa núi đá và đồng lúa ở Tam Cốc, Ninh Bình"
          fetchPriority="high"
        />
        <div className="heroContent">
          <h1>Hành trình của bạn</h1>
          <p>Lên kế hoạch cho những chuyến đi đáng nhớ.</p>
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
      <section className="mytrips">
        <div className="between filters">
          <div className="tabs">
            {tabs.map(({ name, icon: Icon }, i) => (
              <button key={name} className={tab === i ? 'active' : ''} onClick={() => setTab(i)}>
                <Icon />
                {name} <span>{p.trips.filter((t) => filter(t) === i).length}</span>
              </button>
            ))}
          </div>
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
          <div className="tripgrid">
            {trips.map((t) => (
              <a className="tripcard" key={t.id} href={'#trip/' + t.id}>
                <Cover src={t.cover} alt={t.destination} />
                <span className="badge">{durationLabel(t.days.length)}</span>
                <div>
                  <h3 title={t.title} className="ellipsis">
                    {t.title}
                  </h3>
                  <p className="row">
                    <MapPin />
                    <span className="ellipsis">{t.destination}</span>
                  </p>
                  <div className="between">
                    <span className="row">
                      <CalendarDays />
                      {fmt(t.start)}
                      {t.end !== t.start ? ' – ' + fmt(t.end, 'dd/MM/yyyy') : '/' + t.start.slice(0, 4)}
                    </span>
                    <span className="row">
                      <Users />
                      {t.people}
                    </span>
                  </div>
                </div>
              </a>
            ))}
          </div>
        ) : (
          <div className="empty">
            <img alt="" src="/empty.svg" />
            <div>
              <h3>
                {query
                  ? 'Không tìm thấy chuyến đi'
                  : tab === 1
                    ? 'Chưa có chuyến đi đã qua'
                    : tab === 2
                      ? 'Chưa có chuyến đi lưu trữ'
                      : 'Chưa có chuyến đi sắp tới'}
              </h3>
              <p>
                {query
                  ? 'Thử tìm theo tên khác hoặc điểm đến.'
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
                !tab && (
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
  const t = shared ? p.view : p.trips.find((t) => 'trip/' + t.id === p.path)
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
                Ngoại tuyến · Chỉ có thể tick checklist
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
              ? 'Chưa có bản ngoại tuyến.'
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
