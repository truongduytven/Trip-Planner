import { z } from 'zod'
import { mutation, revision, route } from '@/lib/api'
import { loadTrips, Failure, lockTrip } from '@/lib/db'
import { tripSchema } from '@/lib/trip'
import { resize } from '@/lib/schedule'

export const GET = route(async ({ c, params }) => {
  const [trip] = await loadTrips(c, z.uuid().parse(params.id))
  if (!trip) throw new Failure()
  return trip
})
export const DELETE = route(async ({ c, params, body }) => {
  const id = z.uuid().parse(params.id)
  const data = z.strictObject({ revision: revision.optional() }).parse(body)
  await lockTrip(c, id, data.revision)
  await c.query('DELETE FROM trips WHERE id=$1', [id])
  return { ok: true }
})
const { title, destination, start, end, timezone, people, cover, budget } = tripSchema.shape
const metadata = z
  .strictObject({ title, destination, start, end, timezone, people, cover, budget })
  .partial()
const schema = z.strictObject({
  revision,
  changes: metadata,
  resolutions: z.record(z.uuid(), z.union([z.literal('delete'), start])).optional(),
})
export const PATCH = mutation(schema, async ({ c, id, data }) => {
  const m = data.changes
  if (!Object.keys(m).length) throw new Failure('Chưa có thay đổi.', 400)
  let schedule = {}
  if (m.start || m.end) {
    const { rows } = await c.query(
      'SELECT start_date::text AS start,end_date::text AS end FROM trips WHERE id=$1',
      [id],
    )
    schedule = await resize(
      c,
      id,
      m.start ?? rows[0].start,
      m.end ?? rows[0].end,
      data.resolutions ?? {},
    )
  }
  await c.query(
    `UPDATE trips SET title=coalesce($2,title),destination=coalesce($3,destination),
    start_date=coalesce($4,start_date),end_date=coalesce($5,end_date),timezone=coalesce($6,timezone),
    people=coalesce($7,people),cover=coalesce($8,cover),budget=coalesce($9,budget) WHERE id=$1`,
    [id, m.title, m.destination, m.start, m.end, m.timezone, m.people, m.cover, m.budget],
  )
  return { ...m, ...schedule }
})
