import Dexie, { type Table } from 'dexie'
import { useEffect, useState, useCallback, useRef } from 'react'
import type { Plan, Trip } from './trip'
type Op = { seq?: number; tripId: string; operationId: string; itemId: string; done: boolean }
const db = new Dexie('TripPlanner') as Dexie & { trips: Table<Trip, string>; ops: Table<Op, number> }
db.version(1).stores({ trips: 'id', ops: '++seq,tripId,&operationId' })
export async function api<T = Trip>(path = '', method = 'GET', body?: unknown): Promise<T> {
  const r = await fetch('/api/' + (path.startsWith('view/') ? path : 'trips' + path), {
    method,
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'X-Trip-Client': '1' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  })
  const result = await r.json()
  if (!r.ok) throw Error(result.error || 'Không thể lưu thay đổi.')
  return result
}
function apply(trip: Trip, op: Op) {
  for (const g of trip.groups) for (const item of g.items) if (item.id === op.itemId) item.done = op.done
}
export const message = (err: unknown) =>
  err instanceof Error && err.name !== 'TypeError'
    ? err.message
    : 'Kết nối bị gián đoạn. Vui lòng thử lại.'
export function usePlanner() {
  const [trips, setTrips] = useState<Trip[]>([]),
    [path, setPath] = useState(''),
    [offline, setOffline] = useState(false),
    [pending, setPending] = useState(0),
    [error, setError] = useState(''),
    [toast, setToast] = useState(''),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true)
  const [view, setView] = useState<Trip>()
  const [pendingSchedule, setPendingSchedule] = useState<Pick<Trip, 'id' | 'days'>>()
  // Serialize server writes with the local outbox to preserve the order of toggles.
  const chain = useRef(Promise.resolve())
  const enqueue = useCallback((job: () => Promise<void>) => {
    const next = chain.current.then(job)
    chain.current = next.catch((e) => setError(message(e)))
    return next
  }, [])
  const local = useCallback(async () => {
    setTrips(await db.trips.toArray())
    setPending(await db.ops.count())
  }, [])
  const flush = useCallback(
    async (onlyId?: string) => {
      const ids = onlyId ? [onlyId] : await db.ops.orderBy('tripId').uniqueKeys()
      const failures: unknown[] = []
      for (const id of ids) {
        try {
          while (navigator.onLine) {
            const ops = await db.ops.where('tripId').equals(id).limit(100).toArray()
            if (!ops.length) break
            const next = await api('/' + id + '/sync', 'POST', ops)
            await db.transaction('rw', db.ops, db.trips, async () => {
              await db.ops.bulkDelete(ops.map((x) => x.seq!))
              for (const op of await db.ops.where('tripId').equals(id).toArray()) apply(next, op)
              await db.trips.put(next)
            })
            await local()
            setError('')
          }
        } catch (err) {
          failures.push(err)
        }
      }
      if (failures.length) throw failures[0]
    },
    [local],
  )
  const refresh = useCallback(
    () =>
      enqueue(async () => {
        const anchor = location.hash.slice(1)
        setPath(anchor)
        setError('')
        setOffline(!navigator.onLine)
        try {
          if (anchor.startsWith('view/')) {
            setView(undefined)
            if (!/^view\/[a-f0-9]{64}$/.test(anchor)) throw Error('Liên kết không hợp lệ.')
            const v = await api(anchor)
            setView({ ...v, groups: [], expenses: [], people: 0, budget: 0, token: null })
            return
          }
          await local()
          if (!navigator.onLine) return
          const index = await api<Pick<Trip, 'id' | 'revision' | 'token'>[]>()
          const all: Trip[] = []
          for (const meta of index) {
            const cached = await db.trips.get(meta.id)
            all.push(
              cached?.revision === meta.revision ? { ...cached, ...meta } : await api('/' + meta.id),
            )
          }
          await db.transaction('rw', db.trips, db.ops, async () => {
            await db.trips.clear()
            for (const op of await db.ops.toArray()) {
              const trip = all.find((t) => t.id === op.tripId)
              if (trip) apply(trip, op)
            }
            await db.trips.bulkPut(all)
          })
          await local()
          if (anchor.startsWith('claim/')) {
            const t = await api('/claim', 'POST', anchor.slice(6))
            await db.trips.put(t)
            await local()
            location.replace('#trip/' + t.id)
          }
          await flush()
        } finally {
          setLoading(false)
        }
      }),
    [enqueue, flush, local],
  )
  useEffect(() => {
    const init = () => {
      void refresh().catch(() => {})
    }
    const disconnect = () => setOffline(true)
    const initialShared = location.hash.startsWith('#view/')
    const navigate = () => {
      const h = location.hash.slice(1)
      if (h.startsWith('view/') || h.startsWith('claim/') || initialShared) {
        location.reload()
        return
      }
      setPath(h)
      if (h === 'explore')
        requestAnimationFrame(() =>
          document.getElementById('explore')?.scrollIntoView({
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
          }),
        )
      else window.scrollTo(0, 0)
    }
    init()
    window.addEventListener('hashchange', navigate)
    window.addEventListener('offline', disconnect)
    window.addEventListener('online', init)
    const interval = setInterval(() => {
      if (navigator.onLine && !location.hash.startsWith('#view/')) void enqueue(flush)
    }, 20000)
    return () => {
      clearInterval(interval)
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('offline', disconnect)
      window.removeEventListener('online', init)
    }
    // The initial mode changes only on a full navigation to/from a shared page.
  }, [enqueue, flush, refresh])
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(''), 2800)
      return () => clearTimeout(timer)
    }
  }, [toast])
  function tick(t: Trip, itemId: string, done: boolean) {
    const op = { tripId: t.id, itemId, done, operationId: crypto.randomUUID() }
    setTrips((current) =>
      current.map((v) => {
        if (v.id !== t.id) return v
        const copy = structuredClone(v)
        apply(copy, op)
        return copy
      }),
    )
    void enqueue(async () => {
      await db.transaction('rw', db.ops, db.trips, async () => {
        const current = await db.trips.get(t.id)
        if (!current) throw Error('Không tìm thấy bản lưu.')
        apply(current, op)
        await db.ops.add(op)
        await db.trips.put(current)
      })
      await local()
    })
      .then(() => enqueue(() => flush(t.id)))
      .catch(() => local())
  }
  async function write(path: string, method: string, data?: unknown) {
    if (!navigator.onLine) {
      setError('Thao tác này cần kết nối mạng.')
      return false
    }
    setBusy(true)
    setError('')
    try {
      await enqueue(async () => {
        if (path) await flush(path.split('/')[1])
        const result = await api(path, method, data)
        if (method === 'DELETE' && !path.endsWith('/share')) {
          await db.trips.delete(path.slice(1))
          location.hash = ''
        } else {
          await db.trips.put(result)
          if (!path) location.hash = 'trip/' + result.id
        }
        await local()
        setToast(method === 'DELETE' ? 'Đã cập nhật' : 'Đã lưu thành công')
      })
      return true
    } catch {
      return false
    } finally {
      setBusy(false)
    }
  }
  async function saveSchedule(t: Trip, days: Trip['days']) {
    // Keep the last confirmed schedule in IndexedDB until the server accepts the new one.
    setPendingSchedule({ id: t.id, days })
    try {
      return await write('/' + t.id, 'PUT', { ...t, days })
    } finally {
      setPendingSchedule(undefined)
    }
  }
  return {
    trips: pendingSchedule
      ? trips.map((t) => (t.id === pendingSchedule.id ? { ...t, days: pendingSchedule.days } : t))
      : trips,
    saveSchedule,
    path,
    view,
    offline,
    busy,
    loading,
    pending,
    error,
    setError,
    toast,
    setToast,
    refresh,
    tick,
    create: (p: Plan) => write('', 'POST', p),
    save: (t: Trip) => write('/' + t.id, 'PUT', t),
    remove: (t: Trip) => write('/' + t.id, 'DELETE'),
    share: (t: Trip) => write('/' + t.id + '/share', t.token ? 'DELETE' : 'POST'),
  }
}
export type Planner = ReturnType<typeof usePlanner>
