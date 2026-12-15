import { useEffect, useState, useCallback, useRef } from 'react'
import type { Plan, Trip, TripSummary } from './trip'
import {
  apply,
  nextBatch,
  offlineIndex,
  offlineTrip,
  offlineTrips,
  queuedTrips,
  queueTick,
  removeCopy,
  updateCopy,
} from './offline'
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
export const message = (err: unknown) =>
  err instanceof Error && err.name !== 'TypeError'
    ? err.message
    : 'Kết nối bị gián đoạn. Vui lòng thử lại.'
export function usePlanner() {
  const [trips, setTrips] = useState<TripSummary[]>([]),
    [detail, setDetail] = useState<Trip>(),
    [savedIds, setSavedIds] = useState<string[]>([]),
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
  const navigation = useRef(0)
  const enqueue = useCallback((job: () => Promise<void>) => {
    const next = chain.current.then(job)
    chain.current = next.catch((e) => setError(message(e)))
    return next
  }, [])
  const readIndex = useCallback(async (ownedIds?: Set<string>) => {
    try {
      const { ids, pending } = await offlineIndex(ownedIds)
      setSavedIds(ids)
      setPending(pending)
      return { ids, pending }
    } catch {
      setError('Không truy cập được bộ nhớ ngoại tuyến trên thiết bị này.')
      return { ids: [], pending: 0 }
    }
  }, [])
  const flush = useCallback(
    async (onlyId?: string) => {
      const ids = onlyId ? [onlyId] : await queuedTrips()
      const failures: unknown[] = []
      for (const id of ids) {
        try {
          while (navigator.onLine) {
            const ops = await nextBatch(id)
            if (!ops.length) break
            const next = await api('/' + id + '/sync', 'POST', ops)
            await updateCopy(next, false, ops)
            setDetail((t) => (t?.id === id ? next : t))
            await readIndex()
            setError('')
          }
        } catch (err) {
          failures.push(err)
        }
      }
      if (failures.length) throw failures[0]
    },
    [readIndex],
  )

  const refresh = useCallback(() => {
    const request = ++navigation.current
    const anchor = location.hash.slice(1)
    const id = anchor.startsWith('trip/') ? anchor.slice(5) : ''
    const online = navigator.onLine
    setPath(anchor)
    setOffline(!online)
    setLoading(true)
    setError('')
    setDetail((current) => (current?.id === id ? current : undefined))
    return enqueue(async () => {
      if (request !== navigation.current) return
      let loaded = false
      try {
        if (anchor.startsWith('view/')) {
          setView(undefined)
          if (!/^view\/[a-f0-9]{64}$/.test(anchor)) throw Error('Liên kết không hợp lệ.')
          if (!online) return
          const v = await api(anchor)
          setView({ ...v, groups: [], expenses: [], people: 0, budget: 0, token: null })
          return
        }
        if (online && anchor.startsWith('claim/')) {
          const t = await api('/claim', 'POST', anchor.slice(6))
          location.replace('#trip/' + t.id)
          return
        }
        if (id && !/^[a-f0-9-]{36}$/i.test(id)) throw Error('Liên kết không hợp lệ.')
        if (!online) {
          const { ids } = await readIndex()
          if (id) setDetail(ids.includes(id) ? await offlineTrip(id) : undefined)
          else setTrips(ids.length ? await offlineTrips() : [])
          return
        }
        let index
        if (id) {
          const trip = await api('/' + id)
          index = await readIndex()
          if (index.ids.includes(id)) {
            try {
              await updateCopy(trip)
            } catch {
              setError('Không cập nhật được bản ngoại tuyến. Hãy kiểm tra dung lượng thiết bị.')
            }
          }
          setDetail(trip)
        } else {
          const list = await api<TripSummary[]>()
          setTrips(list)
          index = await readIndex(new Set(list.map((t) => t.id)))
        }
        loaded = true
        if (index.pending) await flush()
      } catch (err) {
        if (request !== navigation.current) return
        if (!loaded) {
          setDetail(undefined)
          setTrips([])
        }
        throw err
      } finally {
        if (request === navigation.current) setLoading(false)
      }
    })
  }, [enqueue, flush, readIndex])
  useEffect(() => {
    const init = () => {
      void refresh().catch(() => {})
    }
    const initialShared = location.hash.startsWith('#view/')
    const navigate = () => {
      const h = location.hash.slice(1)
      if (h.startsWith('view/') || h.startsWith('claim/') || initialShared) {
        location.reload()
        return
      }
      init()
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
    window.addEventListener('offline', init)
    window.addEventListener('online', init)
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('offline', init)
      window.removeEventListener('online', init)
    }
  }, [refresh])
  useEffect(() => {
    if (!pending || offline) return
    const interval = setInterval(() => void enqueue(flush), 20000)
    return () => clearInterval(interval)
  }, [enqueue, flush, offline, pending])
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(''), 2800)
      return () => clearTimeout(timer)
    }
  }, [toast])
  async function toggleOffline(t: Trip) {
    const saved = savedIds.includes(t.id)
    setBusy(true)
    setError('')
    try {
      await enqueue(async () => {
        if (saved) {
          await removeCopy(t.id)
        } else {
          const fresh = await api('/' + t.id)
          await updateCopy(fresh, true)
          setDetail(fresh)
        }
        await readIndex()
        setToast(saved ? 'Đã gỡ bản ngoại tuyến khỏi thiết bị' : 'Đã lưu ngoại tuyến trên thiết bị này')
      })
    } catch {
      // enqueue reports the error
    } finally {
      setBusy(false)
    }
  }
  function tick(t: Trip, itemId: string, done: boolean) {
    const op = { tripId: t.id, itemId, done, operationId: crypto.randomUUID() }
    const copy = structuredClone(t)
    apply(copy, op)
    setDetail(copy)
    if (!savedIds.includes(t.id)) {
      setBusy(true)
      void enqueue(async () => {
        const next = await api('/' + t.id + '/sync', 'POST', [op])
        setDetail(next)
        setError('')
      })
        .catch(() => setDetail(t))
        .finally(() => setBusy(false))
      return
    }
    void enqueue(async () => {
      await queueTick(op)
      await readIndex()
    }).then(
      () => void enqueue(() => flush(t.id)),
      () => setDetail(t),
    )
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
        const id = path.split('/')[1]
        if (id && pending) await flush(id)
        const result = await api(path, method, data)
        if (method === 'DELETE' && !path.endsWith('/share')) {
          await removeCopy(id)
          location.hash = ''
        } else if (!path) {
          location.hash = 'trip/' + result.id
        } else {
          setDetail(result)
          if (savedIds.includes(id)) {
            try {
              await updateCopy(result)
            } catch {
              setError('Đã lưu trên máy chủ nhưng chưa cập nhật được bản ngoại tuyến.')
            }
          }
        }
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
    setPendingSchedule({ id: t.id, days })
    try {
      return await write('/' + t.id, 'PUT', { ...t, days })
    } finally {
      setPendingSchedule(undefined)
    }
  }
  return {
    trips,
    detail:
      detail && pendingSchedule?.id === detail.id ? { ...detail, days: pendingSchedule.days } : detail,
    savedIds,
    toggleOffline,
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
