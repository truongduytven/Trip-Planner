import Dexie, { type Table } from 'dexie'
import type { Trip } from './trip'

export type Op = { seq?: number; tripId: string; operationId: string; itemId: string; done: boolean }
const db = new Dexie('TripPlanner') as Dexie & { trips: Table<Trip, string>; ops: Table<Op, number> }
db.version(1).stores({ trips: 'id', ops: '++seq,tripId,&operationId' })
// The old cache contained every opened trip. Keep pending operations for their next retry.
db.version(2)
  .stores({})
  .upgrade((tx) => tx.table('trips').clear())

export function apply(trip: Trip, op: Op) {
  for (const g of trip.groups) for (const item of g.items) if (item.id === op.itemId) item.done = op.done
}

export async function offlineIndex(ownedIds?: Set<string>) {
  // Reading the application online should not create a local database.
  if (!db.isOpen() && !(await Dexie.exists(db.name))) return { ids: [], pending: 0 }
  return db.transaction('rw', db.trips, db.ops, async () => {
    const ids = await db.trips.toCollection().primaryKeys()
    if (ownedIds) await db.trips.bulkDelete(ids.filter((id) => !ownedIds.has(id)))
    return {
      ids: ownedIds ? ids.filter((id) => ownedIds.has(id)) : ids,
      pending: await db.ops.count(),
    }
  })
}

export const offlineTrip = (id: string) => db.trips.get(id)
export const offlineTrips = () => db.trips.toArray()

export async function removeCopy(id: string) {
  if (!db.isOpen()) return
  await db.transaction('rw', db.trips, db.ops, async () => {
    if (await db.ops.where({ tripId: id }).count())
      throw Error('Hãy đồng bộ checklist trước khi gỡ bản ngoại tuyến.')
    await db.trips.delete(id)
  })
}

export async function queueTick(op: Op) {
  await db.transaction('rw', db.trips, db.ops, async () => {
    const current = await db.trips.get(op.tripId)
    if (!current) throw Error('Không tìm thấy bản ngoại tuyến.')
    apply(current, op)
    await db.ops.add(op)
    await db.trips.put(current)
  })
}

export const queuedTrips = () =>
  db.ops
    .orderBy('tripId')
    .uniqueKeys()
    .then((ids) => ids.map(String))
export const nextBatch = (tripId: string) => db.ops.where({ tripId }).limit(100).toArray()

// Only an explicit download can create a copy. Apply pending ticks over new server data,
// including ticks made while a previous batch was being sent.
export async function updateCopy(trip: Trip, create = false, sent: Op[] = []) {
  if (!create && !db.isOpen()) return
  await db.transaction('rw', db.trips, db.ops, async () => {
    if (sent.length) await db.ops.bulkDelete(sent.map((x) => x.seq!))
    for (const op of await db.ops.where({ tripId: trip.id }).toArray()) apply(trip, op)
    if (create || (await db.trips.where({ id: trip.id }).count()))
      await db.trips.put({ ...trip, token: null })
  })
}
