import { route } from '@/lib/api'
import { createTrip } from '@/lib/db'
import { tripSchema } from '@/lib/trip'
export const GET = route(async ({ c }) => {
  // Keep uploaded photos out of the list payload.
  return (
    await c.query(
      `SELECT id, title, destination, start_date::text AS start, end_date::text AS end,
                    timezone, people, archived,
                    CASE WHEN cover LIKE 'data:%' THEN '/api/trips/' || id || '/cover?v=' || revision
                         ELSE cover END AS cover
               FROM trips ORDER BY start_date, updated_at DESC`,
    )
  ).rows
})
export const POST = route(async ({ c, body }) => {
  const id = await createTrip(c, tripSchema.parse(body))
  return { id }
})
